import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const MAX_FILES_PER_RUN = 5;
const DRY_RUN = process.argv.includes('--dry-run');

function findJsonReport() {
  const candidates = ['reports/results.json', 'test-results/results.json'];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * Recursively extracts failed test details + failure attachments from Playwright's JSON report.
 */
function extractFailures(report) {
  const failures = [];

  function walkSuite(suite, parentFile) {
    const suiteFile = suite.file || parentFile;
    for (const spec of suite.specs || []) {
      const specFile = spec.file || suiteFile;
      for (const t of spec.tests || []) {
        const failedResult = (t.results || []).find(
          (r) => r.status === 'failed' || r.status === 'timedOut'
        );
        if (!failedResult) continue;

        const attachments = failedResult.attachments || [];
        const screenshot = attachments.find(
          (a) => a.contentType === 'image/png' || (a.path && a.path.endsWith('.png'))
        );
        const errorContext = attachments.find(
          (a) => a.name === 'error-context' || (a.path && a.path.endsWith('error-context.md'))
        );

        const errMsg = [
          failedResult.error?.message,
          failedResult.error?.stack,
        ]
          .filter(Boolean)
          .join('\n');

        failures.push({
          file: specFile,
          title: spec.title,
          error: errMsg || 'Unknown Playwright failure',
          screenshotPath: screenshot?.path || null,
          errorContextPath: errorContext?.path || null,
        });
      }
    }
    for (const child of suite.suites || []) {
      walkSuite(child, suiteFile);
    }
  }

  for (const suite of report.suites || []) {
    walkSuite(suite, suite.file);
  }
  return failures;
}

function getRecentGitDiff() {
  if (!fs.existsSync('.git')) return '';
  try {
    return execSync('git diff HEAD~1 HEAD --stat', { encoding: 'utf-8' }).trim();
  } catch {
    return '';
  }
}

/**
 * Calls OpenRouter (sk-or-...) using NVIDIA Nemotron or Google Gemini (AIza...) to triage
 * APP_BUG vs TEST_DRIFT and return a minimal patch for the failing .spec.ts file.
 */
async function analyzeWithLLM({ testCode, error, errorContext, screenshotBase64, gitDiff }) {
  const apiKey =
    process.env.LLM_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const prompt = [
    'You are a senior QA engineer triaging a failed Playwright test in CI.',
    'Classify the failure as either "APP_BUG" or "TEST_DRIFT":',
    '- APP_BUG: 500 errors, crashes, missing features, wrong business calculations, or broken backend.',
    '- TEST_DRIFT: Intentional UI copy/selector/route/modal changes where the feature still works.',
    '',
    'Return ONLY valid JSON with keys:',
    '{ "classification": "APP_BUG" | "TEST_DRIFT", "explanation": "short reason", "patchedCode": "full updated file string or null" }',
    '',
    'If APP_BUG, set patchedCode to null. If TEST_DRIFT, make the minimal edit to the test file.',
    '',
    '--- ERROR ---',
    error,
    '',
    errorContext ? `--- FAILURE ARIA SNAPSHOT (error-context.md) ---\n${errorContext}\n` : '',
    gitDiff ? `--- RECENT GIT DIFF ---\n${gitDiff}\n` : '',
    '--- TEST FILE ---',
    testCode,
  ].join('\n');

  try {
    let rawText = null;

    if (apiKey.startsWith('sk-or-')) {
      const content = [{ type: 'text', text: prompt }];
      if (screenshotBase64) {
        content.push({
          type: 'image_url',
          image_url: { url: `data:image/png;base64,${screenshotBase64}` },
        });
      }

      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-super-vl:free',
          messages: [{ role: 'user', content }],
          response_format: { type: 'json_object' },
        }),
      });
      if (!res.ok) {
        console.warn(`[ci-heal] OpenRouter returned ${res.status}: ${await res.text()}`);
        return null;
      }
      const data = await res.json();
      rawText = data.choices?.[0]?.message?.content;
    } else {
      const parts = [{ text: prompt }];
      if (screenshotBase64) {
        parts.push({
          inlineData: { mimeType: 'image/png', data: screenshotBase64 },
        });
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );
      if (!res.ok) {
        console.warn(`[ci-heal] Gemini returned ${res.status}: ${await res.text()}`);
        return null;
      }
      const data = await res.json();
      rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    }

    if (!rawText) return null;
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.warn(`LLM triage failed: ${err.message}`);
    return null;
  }
}

/**
 * Offline heuristic triage fallback when no LLM_API_KEY is configured.
 * Useful for local Stage 3 testing & learning without external API keys.
 */
function analyzeOfflineHeuristic({ testCode, error, errorContext }) {
  // Never heal assertion mismatches on business data or server errors
  if (/500|Internal Server Error|expect\(received\)/i.test(error)) {
    return {
      classification: 'APP_BUG',
      explanation: 'Assertion or server error detected; refusing to mask potential app bug.',
      patchedCode: null,
    };
  }

  // Look for a timed-out raw locator('...') call in the error
  const locatorMatch = error.match(/locator\(['"]([^'"]+)['"]\)/);
  if (!locatorMatch || !errorContext) {
    return {
      classification: 'APP_BUG',
      explanation: 'No drifted locator or error-context snapshot available for offline triage.',
      patchedCode: null,
    };
  }

  const brokenSelector = locatorMatch[1];
  const selectorTokens = brokenSelector
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 2 && !['old', 'btn', 'link', 'input', 'nav'].includes(t));

  // Scan error-context.md ARIA tree for a matching interactive element
  const roleRegex = /^\s*-\s+(button|link|searchbox|textbox|spinbutton|combobox|radio|checkbox)\s+"([^"]+)"/gm;
  let best = null;
  let bestScore = 0;

  let m;
  while ((m = roleRegex.exec(errorContext)) !== null) {
    const [, role, name] = m;
    const nameLower = name.toLowerCase();
    let score = 0;
    for (const token of selectorTokens) {
      if (nameLower.includes(token)) score += 20;
    }
    if (brokenSelector.toLowerCase().includes(role)) score += 10;
    if (score > bestScore) {
      bestScore = score;
      best = { role, name };
    }
  }

  if (!best || bestScore < 20) {
    return {
      classification: 'APP_BUG',
      explanation: `Could not find a confident replacement for "${brokenSelector}" in error-context.md.`,
      patchedCode: null,
    };
  }

  const replacement = `getByRole('${best.role}', { name: '${best.name.replace(/'/g, "\\'")}' })`;
  const targetCallDouble = `locator("${brokenSelector}")`;
  const targetCallSingle = `locator('${brokenSelector}')`;

  let patchedCode = null;
  if (testCode.includes(targetCallSingle)) {
    patchedCode = testCode.replace(targetCallSingle, replacement);
  } else if (testCode.includes(targetCallDouble)) {
    patchedCode = testCode.replace(targetCallDouble, replacement);
  }

  if (!patchedCode) {
    return {
      classification: 'APP_BUG',
      explanation: `Broken selector "${brokenSelector}" was not found literally in test source.`,
      patchedCode: null,
    };
  }

  return {
    classification: 'TEST_DRIFT',
    explanation: `Replaced drifted "${brokenSelector}" with "${replacement}" based on failure ARIA snapshot.`,
    patchedCode,
  };
}

async function analyzeAndPatch(context) {
  const llmResult = await analyzeWithLLM(context);
  if (llmResult) return llmResult;
  return analyzeOfflineHeuristic(context);
}

function resolveSpecPath(fileFromReport) {
  if (fs.existsSync(fileFromReport)) return fileFromReport;
  const underTests = path.join('tests', fileFromReport);
  if (fs.existsSync(underTests)) return underTests;
  return fileFromReport;
}

async function main() {
  const reportPath = findJsonReport();
  if (!reportPath) {
    console.log('No Playwright JSON report found (reports/results.json or test-results/results.json). Exiting.');
    process.exit(0);
  }

  const report = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
  const failures = extractFailures(report);

  if (failures.length === 0) {
    console.log('No failed tests found in JSON report.');
    process.exit(0);
  }

  // Deduplicate by spec file so each file is patched once
  const byFile = new Map();
  for (const f of failures) {
    const resolved = resolveSpecPath(f.file);
    if (!byFile.has(resolved)) {
      byFile.set(resolved, { ...f, file: resolved });
    }
  }

  // Guardrail: cap blast radius
  if (byFile.size > MAX_FILES_PER_RUN) {
    console.log(
      `Blast-radius guardrail triggered: ${byFile.size} files failed (limit: ${MAX_FILES_PER_RUN}). Likely an environment/outage issue; skipping auto-heal.`
    );
    process.exit(0);
  }

  const gitDiff = getRecentGitDiff();
  const patchedFiles = [];

  for (const fail of byFile.values()) {
    if (!fs.existsSync(fail.file)) {
      console.log(`Skipping ${fail.file}: file not found on disk.`);
      continue;
    }

    const originalCode = fs.readFileSync(fail.file, 'utf-8');
    const screenshotBase64 =
      fail.screenshotPath && fs.existsSync(fail.screenshotPath)
        ? fs.readFileSync(fail.screenshotPath, 'base64')
        : null;
    const errorContext =
      fail.errorContextPath && fs.existsSync(fail.errorContextPath)
        ? fs.readFileSync(fail.errorContextPath, 'utf-8')
        : null;

    console.log(`\nTriaging ${fail.file} ("${fail.title}")...`);
    const result = await analyzeAndPatch({
      testCode: originalCode,
      error: fail.error,
      errorContext,
      screenshotBase64,
      gitDiff,
    });

    if (result.classification !== 'TEST_DRIFT' || !result.patchedCode) {
      console.log(`Skipping ${fail.file}: classified as ${result.classification} — ${result.explanation}`);
      continue;
    }

    // Apply patch and verify by re-running only this test file
    fs.writeFileSync(fail.file, result.patchedCode, 'utf-8');
    console.log(`Applied candidate patch to ${fail.file}. Verifying with npx playwright test...`);

    try {
      const cliTarget = fail.file.replace(/\\/g, '/');
      execSync(`npx playwright test "${cliTarget}"`, { stdio: 'inherit' });
      console.log(`Verified green: ${fail.file}`);
      patchedFiles.push({ file: fail.file, reason: result.explanation });
    } catch {
      console.log(`Patch for ${fail.file} did not pass. Reverting.`);
      fs.writeFileSync(fail.file, originalCode, 'utf-8');
    }
  }

  if (patchedFiles.length === 0) {
    console.log('\nNo verified patches produced.');
    process.exit(0);
  }

  const branch = `auto-heal/run-${process.env.GITHUB_RUN_ID || Date.now()}`;
  const prBody = [
    '## Automated Playwright Test Drift Fix (Stage 3)',
    '',
    'The following test(s) failed in CI due to UI/selector drift and passed after patching:',
    '',
    ...patchedFiles.map((p) => `- \`${p.file}\`: ${p.reason}`),
    '',
    '> Please review the diff carefully before merging to ensure assertions were not weakened.',
  ].join('\n');

  if (DRY_RUN || !fs.existsSync('.git')) {
    console.log('\n[DRY-RUN / NO GIT REPO] Would open PR:');
    console.log(`Branch: ${branch}`);
    console.log(`Body:\n${prBody}`);
    fs.mkdirSync('reports', { recursive: true });
    fs.writeFileSync(
      'reports/ci-heal-summary.json',
      JSON.stringify({ branch, patchedFiles, prBody }, null, 2)
    );
    process.exit(0);
  }

  execSync('git config user.name "playwright-healer[bot]"', { stdio: 'inherit' });
  execSync('git config user.email "bot@users.noreply.github.com"', { stdio: 'inherit' });
  execSync(`git checkout -b ${branch}`, { stdio: 'inherit' });
  execSync('git add -A', { stdio: 'inherit' });
  execSync(
    `git commit -m "test: auto-heal ${patchedFiles.length} drifted Playwright test(s)"`,
    { stdio: 'inherit' }
  );
  execSync(`git push origin ${branch}`, { stdio: 'inherit' });

  const bodyFile = path.resolve('reports/ci-heal-pr-body.md');
  fs.mkdirSync(path.dirname(bodyFile), { recursive: true });
  fs.writeFileSync(bodyFile, prBody, 'utf-8');
  execSync(
    `gh pr create --title "Auto-heal: Fix drifted Playwright tests" --body-file "${bodyFile}"`,
    { stdio: 'inherit' }
  );
}

main().catch((err) => {
  console.error('ci-heal.mjs failed:', err);
  process.exit(1);
});
