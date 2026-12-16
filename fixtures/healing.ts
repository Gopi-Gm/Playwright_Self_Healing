import { test as base, errors, Locator, Page, TestInfo } from '@playwright/test';
import fs from 'fs';
import path from 'path';

export type HealedRecord = {
    testTitle: string;
    file: string;
    action: 'click' | 'fill';
    originalSelector: string;
    healedSelector: string;
    strategy: 'llm' | 'aria-scorer';
    timestamp: string;
};

export type HealApi = {
    click: (selector: string, intent: string) => Promise<void>;
    fill: (selector: string, value: string, intent: string) => Promise<void>;
};

const REPORT_PATH = path.resolve('test-results/healed-selectors.json');
const ACTION_TIMEOUT_MS = 4000;

/**
 * Appends a healed selector entry to test-results/healed-selectors.json
 * so drifted selectors can be reviewed and permanently updated in source.
 */
function recordHeal(entry: HealedRecord): void {
    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    const existing: HealedRecord[] = fs.existsSync(REPORT_PATH)
        ? JSON.parse(fs.readFileSync(REPORT_PATH, 'utf-8'))
        : [];
    existing.push(entry);
    fs.writeFileSync(REPORT_PATH, JSON.stringify(existing, null, 2));
}

/**
 * Optional LLM-based locator suggestion when LLM_API_KEY, OPENROUTER_API_KEY, or GEMINI_API_KEY is set.
 * Supports OpenRouter (sk-or-...) using NVIDIA Nemotron and Google Gemini (AIza...).
 * Returns null if no API key is configured or the request fails.
 */
async function suggestWithLLM(params: {
    failedSelector: string;
    intent: string;
    ariaTree: string;
}): Promise<string | null> {
    const apiKey =
        process.env.LLM_API_KEY ||
        process.env.OPENROUTER_API_KEY ||
        process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    const prompt = [
        'You are a Playwright selector healing assistant.',
        `Failed selector: ${params.failedSelector}`,
        `User intent: ${params.intent}`,
        'Accessibility tree (ariaSnapshot):',
        params.ariaTree,
        'Return ONLY a single Playwright selector string such as role=button[name="Save Changes"] or null if not found. No markdown or explanation.',
    ].join('\n');

    try {
        let text: string | undefined;

        if (apiKey.startsWith('sk-or-')) {
            const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model: process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-super-vl:free',
                    messages: [{ role: 'user', content: prompt }],
                }),
            });
            if (!res.ok) {
                console.warn(`[HEAL:llm] OpenRouter returned ${res.status}: ${await res.text()}`);
                return null;
            }
            const data = (await res.json()) as {
                choices?: Array<{ message?: { content?: string } }>;
            };
            text = data.choices?.[0]?.message?.content?.trim();
        } else {
            const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }],
                    }),
                }
            );
            if (!res.ok) {
                console.warn(`[HEAL:llm] Gemini returned ${res.status}: ${await res.text()}`);
                return null;
            }
            const data = (await res.json()) as {
                candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        }

        if (!text || text.toLowerCase() === 'null') return null;
        return text.replace(/^`|`$/g, '').trim();
    } catch {
        return null;
    }
}

const INTERACTIVE_ROLES = new Set([
    'button',
    'link',
    'textbox',
    'searchbox',
    'spinbutton',
    'combobox',
    'checkbox',
    'radio',
    'menuitem',
    'tab',
    'switch',
]);

function tokenize(text: string): string[] {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter((t) => t.length > 1);
}

/**
 * Deterministic fallback scorer that parses Playwright's ariaSnapshot() YAML
 * and scores interactive elements against the caller's intent and failed selector.
 */
function scoreAriaSnapshot(params: {
    failedSelector: string;
    intent: string;
    ariaTree: string;
}): string | null {
    const intentTokens = tokenize(params.intent);
    const selectorTokens = tokenize(params.failedSelector);
    const queryTokens = Array.from(new Set([...intentTokens, ...selectorTokens]));

    if (queryTokens.length === 0) return null;

    const lineRegex = /^\s*-\s+([a-z]+)\s+"([^"]+)"/;
    let bestScore = 0;
    let bestSelector: string | null = null;

    for (const line of params.ariaTree.split('\n')) {
        const match = line.match(lineRegex);
        if (!match) continue;

        const [, role, name] = match;
        if (!INTERACTIVE_ROLES.has(role)) continue;

        const nameLower = name.toLowerCase();
        const nameTokens = tokenize(name);
        let score = 0;

        // Role match against intent (e.g., "Search button" -> role "button")
        if (intentTokens.includes(role)) {
            score += 25;
        }

        // Exact phrase match inside intent
        if (params.intent.toLowerCase().includes(nameLower)) {
            score += 40;
        }

        // Token overlap between intent/failedSelector and element's accessible name
        for (const token of queryTokens) {
            if (nameTokens.includes(token)) {
                score += 20;
            } else if (nameLower.includes(token)) {
                score += 10;
            }
        }

        if (score > bestScore) {
            bestScore = score;
            const escapedName = name.replace(/"/g, '\\"');
            bestSelector = `role=${role}[name="${escapedName}"]`;
        }
    }

    return bestScore >= 20 ? bestSelector : null;
}

/**
 * Resolves a replacement selector using LLM (if configured) or the local ariaSnapshot scorer.
 */
async function suggestLocator(params: {
    failedSelector: string;
    intent: string;
    ariaTree: string;
}): Promise<{ selector: string; strategy: 'llm' | 'aria-scorer' } | null> {
    const llmResult = await suggestWithLLM(params);
    if (llmResult) {
        return { selector: llmResult, strategy: 'llm' };
    }

    const scorerResult = scoreAriaSnapshot(params);
    if (scorerResult) {
        return { selector: scorerResult, strategy: 'aria-scorer' };
    }

    return null;
}

/**
 * Creates the `heal` helper bound to a Playwright Page and TestInfo.
 */
export function createHealApi(page: Page, testInfo: TestInfo): HealApi {
    async function runWithHealing(
        action: 'click' | 'fill',
        selector: string,
        intent: string,
        exec: (loc: Locator) => Promise<void>
    ): Promise<void> {
        try {
            await exec(page.locator(selector));
        } catch (err) {
            // Only heal TimeoutError (missing/unmatched selector). Re-throw crashes, assertions, etc.
            if (!(err instanceof errors.TimeoutError)) {
                throw err;
            }

            const ariaTree = await page.locator('body').ariaSnapshot();
            const suggestion = await suggestLocator({
                failedSelector: selector,
                intent,
                ariaTree,
            });

            if (!suggestion) {
                throw err;
            }

            const candidate = page.locator(suggestion.selector);
            const matchCount = await candidate.count();

            // Guardrail: replacement must be unambiguous (exactly 1 element)
            if (matchCount !== 1) {
                throw new Error(
                    `Heal rejected for "${selector}": "${suggestion.selector}" matched ${matchCount} elements`
                );
            }

            console.warn(
                `[HEALED:${suggestion.strategy}] (${action}) "${selector}" -> "${suggestion.selector}"`
            );

            await exec(candidate);

            recordHeal({
                testTitle: testInfo.title,
                file: path.relative(process.cwd(), testInfo.file),
                action,
                originalSelector: selector,
                healedSelector: suggestion.selector,
                strategy: suggestion.strategy,
                timestamp: new Date().toISOString(),
            });
        }
    }

    return {
        click: (selector, intent) =>
            runWithHealing('click', selector, intent, (loc) =>
                loc.click({ timeout: ACTION_TIMEOUT_MS })
            ),
        fill: (selector, value, intent) =>
            runWithHealing('fill', selector, intent, (loc) =>
                loc.fill(value, { timeout: ACTION_TIMEOUT_MS })
            ),
    };
}

type HealFixtures = {
    heal: HealApi;
};

export const test = base.extend<HealFixtures>({
    heal: async ({ page }, use, testInfo) => {
        await use(createHealApi(page, testInfo));
    },
});

export { expect } from '@playwright/test';
