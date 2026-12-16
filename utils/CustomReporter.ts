import fs from 'fs';
import path from 'path';
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';

type DisplayStatus = 'passed' | 'expected-fail' | 'failed' | 'skipped';

interface TestEntry {
  title: string;
  tags: string[];
  file: string;
  status: DisplayStatus;
  rawStatus: string;
  durationMs: number;
  error?: string;
}

class CustomReporter implements Reporter {
  private results: TestEntry[] = [];
  private startTime = 0;

  onBegin(_config: FullConfig, _suite: Suite): void {
    this.startTime = Date.now();
    this.results = [];
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const isExpectedFail =
      test.expectedStatus === 'failed' && result.status === 'failed';

    let status: DisplayStatus = 'passed';
    if (isExpectedFail) {
      status = 'expected-fail';
    } else if (result.status === 'failed' || result.status === 'timedOut' || result.status === 'interrupted') {
      status = 'failed';
    } else if (result.status === 'skipped') {
      status = 'skipped';
    }

    const tags = test.title.match(/@[\w-]+/g) ?? [];
    const cleanTitle = test.title.replace(/\s*@[\w-]+/g, '').trim();

    this.results.push({
      title: cleanTitle || test.title,
      tags,
      file: path.relative(process.cwd(), test.location.file),
      status,
      rawStatus: result.status,
      durationMs: result.duration,
      error: result.error?.message ? this.stripAnsi(result.error.message) : undefined,
    });
  }

  onEnd(result: FullResult): void {
    const totalDurationMs = Date.now() - this.startTime;
    const total = this.results.length;
    const passed = this.results.filter((r) => r.status === 'passed').length;
    const expectedFail = this.results.filter((r) => r.status === 'expected-fail').length;
    const failed = this.results.filter((r) => r.status === 'failed').length;
    const skipped = this.results.filter((r) => r.status === 'skipped').length;
    const passPct = total > 0 ? Math.round(((passed + expectedFail) / total) * 100) : 0;
    const generatedAt = new Date().toLocaleString();

    const outputDir = path.resolve(process.cwd(), 'custom-report');
    fs.mkdirSync(outputDir, { recursive: true });

    const rows = this.results
      .map((r) => {
        const tagPills = r.tags
          .map((t) => `<span class="tag">${this.escapeHtml(t)}</span>`)
          .join('');
        const statusLabel =
          r.status === 'expected-fail' ? 'expected fail' : r.rawStatus;
        const errorCell = r.error
          ? `<details><summary class="err-summary">${this.escapeHtml(
              r.error.split('\n')[0].slice(0, 110)
            )}</summary><pre class="err-pre">${this.escapeHtml(r.error)}</pre></details>`
          : '<span class="muted">-</span>';

        return `
      <tr data-status="${r.status}" data-search="${this.escapeHtml(
          `${r.file} ${r.title} ${r.tags.join(' ')}`.toLowerCase()
        )}">
        <td class="file-col">${this.escapeHtml(r.file)}</td>
        <td>
          <div class="test-title">${this.escapeHtml(r.title)}</div>
          ${tagPills ? `<div class="tags">${tagPills}</div>` : ''}
        </td>
        <td><span class="badge ${r.status}">${this.escapeHtml(statusLabel)}</span></td>
        <td class="dur-col">${this.formatDuration(r.durationMs)}</td>
        <td class="err-col">${errorCell}</td>
      </tr>`;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Playwright Test Report</title>
  <style>
    :root {
      --bg: #f4f6f9;
      --surface: #ffffff;
      --border: #e2e8f0;
      --text: #1e293b;
      --muted: #64748b;
      --pass: #15803d;
      --pass-bg: #dcfce7;
      --fail: #b91c1c;
      --fail-bg: #fee2e2;
      --xfail: #b45309;
      --xfail-bg: #fef3c7;
      --skip: #475569;
      --skip-bg: #f1f5f9;
      --accent: #2563eb;
    }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      margin: 0;
      padding: 24px 32px;
      background: var(--bg);
      color: var(--text);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 18px;
    }
    h1 { margin: 0; font-size: 24px; font-weight: 700; }
    .meta { color: var(--muted); font-size: 13px; }
    .summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 12px;
      margin-bottom: 14px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 16px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }
    .card .label { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
    .card .value { font-size: 20px; font-weight: 700; margin-top: 4px; }
    .card.pass .value { color: var(--pass); }
    .card.fail .value { color: var(--fail); }
    .card.xfail .value { color: var(--xfail); }
    .progress-wrap {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 16px;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .progress-bar {
      flex: 1;
      height: 10px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
    }
    .seg-pass { background: #22c55e; }
    .seg-xfail { background: #f59e0b; }
    .seg-fail { background: #ef4444; }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 14px;
    }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; }
    .filter-btn {
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 13px;
      cursor: pointer;
      font-weight: 500;
    }
    .filter-btn.active {
      background: var(--accent);
      color: #fff;
      border-color: var(--accent);
    }
    .search-input {
      padding: 7px 12px;
      border: 1px solid var(--border);
      border-radius: 8px;
      min-width: 260px;
      font-size: 13px;
      background: var(--surface);
    }
    .table-wrap {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
    }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 11px 14px; text-align: left; border-bottom: 1px solid var(--border); vertical-align: top; font-size: 13.5px; }
    th { background: #f8fafc; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: #f8fafc; }
    .file-col { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; color: #334155; white-space: nowrap; }
    .test-title { font-weight: 600; color: var(--text); }
    .tags { margin-top: 5px; display: flex; flex-wrap: wrap; gap: 4px; }
    .tag { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; border: 1px solid #dbeafe; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; text-transform: capitalize; white-space: nowrap; }
    .badge.passed { background: var(--pass-bg); color: var(--pass); }
    .badge.failed { background: var(--fail-bg); color: var(--fail); }
    .badge.expected-fail { background: var(--xfail-bg); color: var(--xfail); }
    .badge.skipped { background: var(--skip-bg); color: var(--skip); }
    .dur-col { white-space: nowrap; color: var(--muted); font-variant-numeric: tabular-nums; }
    .err-col { max-width: 460px; }
    .err-summary { cursor: pointer; color: var(--fail); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
    .err-pre {
      margin: 8px 0 0;
      padding: 10px;
      background: #0f172a;
      color: #f8fafc;
      border-radius: 6px;
      font-size: 12px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .muted { color: var(--muted); }
  </style>
</head>
<body>
  <div class="header">
    <h1>Custom Playwright Test Report</h1>
    <div class="meta">Generated: ${this.escapeHtml(generatedAt)}</div>
  </div>

  <div class="summary">
    <div class="card"><div class="label">Run Status</div><div class="value">${this.escapeHtml(result.status)}</div></div>
    <div class="card"><div class="label">Total</div><div class="value">${total}</div></div>
    <div class="card pass"><div class="label">Passed</div><div class="value">${passed}</div></div>
    <div class="card xfail"><div class="label">Expected Fail</div><div class="value">${expectedFail}</div></div>
    <div class="card fail"><div class="label">Failed</div><div class="value">${failed}</div></div>
    <div class="card"><div class="label">Skipped</div><div class="value">${skipped}</div></div>
    <div class="card"><div class="label">Duration</div><div class="value">${this.formatDuration(totalDurationMs)}</div></div>
  </div>

  <div class="progress-wrap">
    <strong>${passPct}% Healthy</strong>
    <div class="progress-bar">
      <div class="seg-pass" style="width:${total ? (passed / total) * 100 : 0}%"></div>
      <div class="seg-xfail" style="width:${total ? (expectedFail / total) * 100 : 0}%"></div>
      <div class="seg-fail" style="width:${total ? (failed / total) * 100 : 0}%"></div>
    </div>
    <span class="meta">${passed + expectedFail} / ${total} expected outcomes</span>
  </div>

  <div class="toolbar">
    <div class="filters">
      <button class="filter-btn active" data-filter="all">All (${total})</button>
      <button class="filter-btn" data-filter="passed">Passed (${passed})</button>
      <button class="filter-btn" data-filter="expected-fail">Expected Fail (${expectedFail})</button>
      <button class="filter-btn" data-filter="failed">Failed (${failed})</button>
      <button class="filter-btn" data-filter="skipped">Skipped (${skipped})</button>
    </div>
    <input id="searchBox" class="search-input" type="search" placeholder="Filter by file, test name, or @tag..." />
  </div>

  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>File</th>
          <th>Test</th>
          <th>Status</th>
          <th>Duration</th>
          <th>Details / Error</th>
        </tr>
      </thead>
      <tbody id="reportBody">${rows}
      </tbody>
    </table>
  </div>

  <script>
    (function () {
      let currentFilter = 'all';
      const buttons = document.querySelectorAll('.filter-btn');
      const searchBox = document.getElementById('searchBox');
      const rows = Array.from(document.querySelectorAll('#reportBody tr'));

      function applyFilters() {
        const query = (searchBox.value || '').trim().toLowerCase();
        rows.forEach((row) => {
          const statusMatch = currentFilter === 'all' || row.dataset.status === currentFilter;
          const searchMatch = !query || (row.dataset.search || '').includes(query);
          row.style.display = statusMatch && searchMatch ? '' : 'none';
        });
      }

      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          buttons.forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          currentFilter = btn.dataset.filter || 'all';
          applyFilters();
        });
      });

      searchBox.addEventListener('input', applyFilters);
    })();
  </script>
</body>
</html>`;

    fs.writeFileSync(path.join(outputDir, 'report.html'), html, 'utf8');
  }

  private stripAnsi(value: string): string {
    return value.replace(/\u001b\[[0-9;]*m/g, '');
  }

  private formatDuration(ms: number): string {
    if (ms < 1000) return `${ms} ms`;
    const totalSec = ms / 1000;
    if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
    const mins = Math.floor(totalSec / 60);
    const secs = (totalSec % 60).toFixed(1);
    return `${mins}m ${secs}s`;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

export default CustomReporter;
