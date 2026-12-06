import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import config from '../selenium.config.js';

function getGitMeta() {
  const sha = process.env.GITHUB_SHA
    ? process.env.GITHUB_SHA.slice(0, 8)
    : (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'local'; } })();
  const branch = process.env.GITHUB_REF_NAME
    || (() => { try { return execSync('git branch --show-current', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'unknown'; } })();
  return { sha, branch };
}

export function generateHtmlReport(results, outputPath = config.paths.htmlReport) {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const { sha, branch } = getGitMeta();

  const totalTests = results.length;
  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  const skipped = results.filter(r => r.status === 'SKIPPED' || r.status === 'BLOCKED').length;
  const passRate = totalTests > 0 ? ((passed / totalTests) * 100).toFixed(1) : '0';
  const totalDuration = results.reduce((acc, r) => acc + (r.duration || 0), 0);

  const categories = [...new Set(results.map(r => r.category || 'General'))];
  const categoryCards = categories.map(cat => {
    const inCat = results.filter(r => (r.category || 'General') === cat);
    const catPassed = inCat.filter(r => r.status === 'PASS').length;
    const catFailed = inCat.filter(r => r.status === 'FAIL').length;
    const catRate = inCat.length > 0 ? ((catPassed / inCat.length) * 100).toFixed(0) : '0';
    return `
      <div class="cat-card">
        <div class="cat-title">${cat}</div>
        <div class="cat-stats">${catPassed}/${inCat.length} Passed (${catRate}%)</div>
        <div class="bar-container">
          <div class="bar-fill" style="width: ${catRate}%;"></div>
        </div>
      </div>
    `;
  }).join('');

  const rowsHtml = results.map(r => {
    const badgeClass = r.status === 'PASS' ? 'badge-pass' : (r.status === 'FAIL' ? 'badge-fail' : 'badge-skip');
    return `
      <tr>
        <td><code>${r.testId}</code></td>
        <td><strong>${r.category || 'General'}</strong></td>
        <td>${r.scenario}</td>
        <td><span class="badge ${badgeClass}">${r.status}</span></td>
        <td>${r.duration} ms</td>
        <td>${r.error ? `<span class="err-text">${r.error}</span>` : '—'}</td>
        <td>${r.screenshot ? `<a href="../screenshots/${r.screenshot}" target="_blank">View</a>` : '—'}</td>
      </tr>
    `;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>StockSmart AI — Selenium Web E2E Test Execution Report</title>
  <style>
    :root {
      --bg: #0f172a;
      --card-bg: #1e293b;
      --border: #334155;
      --text: #f8fafc;
      --text-muted: #94a3b8;
      --pass: #10b981;
      --fail: #ef4444;
      --skip: #f59e0b;
      --primary: #6366f1;
    }
    body {
      margin: 0;
      padding: 30px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
    }
    .header {
      margin-bottom: 25px;
      border-bottom: 1px solid var(--border);
      padding-bottom: 15px;
    }
    h1 { margin: 0 0 8px 0; font-size: 24px; color: #ffffff; }
    .sub { color: var(--text-muted); font-size: 13px; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
      margin-bottom: 25px;
    }
    .metric-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      padding: 16px;
      border-radius: 12px;
      text-align: center;
    }
    .metric-val {
      font-size: 28px;
      font-weight: 700;
      margin-top: 4px;
    }
    .metric-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
    }
    .categories-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      margin-bottom: 25px;
    }
    .cat-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      padding: 12px 16px;
      border-radius: 8px;
    }
    .cat-title { font-weight: 600; font-size: 13px; margin-bottom: 4px; }
    .cat-stats { font-size: 12px; color: var(--text-muted); margin-bottom: 8px; }
    .bar-container { background: #334155; height: 6px; border-radius: 3px; overflow: hidden; }
    .bar-fill { background: var(--pass); height: 100%; }
    table {
      width: 100%;
      border-collapse: collapse;
      background: var(--card-bg);
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid var(--border);
    }
    th, td {
      padding: 12px 14px;
      text-align: left;
      border-bottom: 1px solid var(--border);
      font-size: 13px;
    }
    th {
      background: #111827;
      color: var(--text-muted);
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 0.05em;
    }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
    }
    .badge-pass { background: rgba(16, 185, 129, 0.2); color: #34d399; }
    .badge-fail { background: rgba(239, 68, 68, 0.2); color: #f87171; }
    .badge-skip { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }
    .err-text { color: #f87171; font-family: monospace; font-size: 11px; }
    a { color: var(--primary); text-decoration: none; font-weight: 500; }
  </style>
</head>
<body>
  <div class="header">
    <h1>StockSmart AI — Selenium Web E2E Test Execution Report</h1>
    <div class="sub">Generated on ${new Date().toUTCString()} | Branch: <code>${branch}</code> | Commit: <code>${sha}</code> | Target: ${config.baseUrl}</div>
  </div>

  <div class="summary-grid">
    <div class="metric-card">
      <div class="metric-label">Total Tests</div>
      <div class="metric-val">${totalTests}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Passed</div>
      <div class="metric-val" style="color: var(--pass);">${passed}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Failed</div>
      <div class="metric-val" style="color: var(--fail);">${failed}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Skipped / Blocked</div>
      <div class="metric-val" style="color: var(--skip);">${skipped}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Pass Percentage</div>
      <div class="metric-val" style="color: var(--pass);">${passRate}%</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Total Duration</div>
      <div class="metric-val">${(totalDuration / 1000).toFixed(1)}s</div>
    </div>
  </div>

  <h2 style="font-size: 16px; margin: 20px 0 10px;">Module-wise Pass Rates</h2>
  <div class="categories-grid">
    ${categoryCards}
  </div>

  <h2 style="font-size: 16px; margin: 20px 0 10px;">Detailed Execution Log</h2>
  <table>
    <thead>
      <tr>
        <th>Test ID</th>
        <th>Category</th>
        <th>Scenario</th>
        <th>Status</th>
        <th>Duration</th>
        <th>Defect / Error</th>
        <th>Screenshot</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>`;

  const tmpPath = `${outputPath}.tmp-${process.pid}`;
  fs.writeFileSync(tmpPath, html, 'utf8');
  fs.renameSync(tmpPath, outputPath);
  console.log(`[HTML Report Generated]: ${outputPath}`);
  return outputPath;
}

export default generateHtmlReport;
