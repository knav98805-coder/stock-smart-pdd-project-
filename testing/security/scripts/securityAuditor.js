import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import ExcelJS from 'exceljs';

const ROOT_DIR = process.cwd().includes('security') ? path.resolve(process.cwd(), '../../') : process.cwd();
const REPORTS_DIR = path.resolve(ROOT_DIR, 'testing/security/reports');

if (!fs.existsSync(REPORTS_DIR)) {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
}

function getGitMeta() {
  const sha = process.env.GITHUB_SHA
    ? process.env.GITHUB_SHA.slice(0, 8)
    : (() => { try { return execSync('git rev-parse --short HEAD', { cwd: ROOT_DIR, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'local'; } })();
  const branch = process.env.GITHUB_REF_NAME
    || (() => { try { return execSync('git branch --show-current', { cwd: ROOT_DIR, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'unknown'; } })();
  return { sha, branch };
}

// 1. Secret Scanning Logic
export function scanForSecrets(dir) {
  const findings = [];
  const secretPatterns = [
    { name: 'Private Key', regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
    { name: 'Hardcoded Google API Key', regex: /AIza[0-9A-Za-z-_]{35}/ },
    { name: 'Hardcoded AWS Access Key', regex: /AKIA[0-9A-Z]{16}/ },
    { name: 'Hardcoded Supabase JWT Secret', regex: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/ },
    { name: 'Hardcoded Auth Password State', regex: /\[password,\s*setPassword\]\s*=\s*useState\(\s*['"][^'"]{4,}['"]\s*\)/ }
  ];

  function traverse(currentDir) {
    if (!fs.existsSync(currentDir)) return;
    const items = fs.readdirSync(currentDir);
    for (const item of items) {
      if (item === 'node_modules' || item === '.git' || item === 'dist' || item === '.temp' || item === 'testing') continue;
      const fullPath = path.join(currentDir, item);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        traverse(fullPath);
      } else if (stat.isFile() && (item.endsWith('.ts') || item.endsWith('.tsx') || item.endsWith('.js') || item.endsWith('.json'))) {
        try {
          const content = fs.readFileSync(fullPath, 'utf8');
          for (const sp of secretPatterns) {
            if (
              sp.regex.test(content) &&
              !fullPath.includes('.env.example') &&
              !fullPath.includes('fixtures') &&
              !fullPath.includes('__tests__') &&
              !fullPath.includes('.test.') &&
              !fullPath.endsWith('securityAuditor.js')
            ) {
              findings.push({
                file: path.relative(ROOT_DIR, fullPath),
                type: sp.name,
                severity: 'CRITICAL',
                recommendation: 'Move credentials to environment variables'
              });
            }
          }
        } catch {
          // ignore unreadable files
        }
      }
    }
  }

  traverse(dir);
  return findings;
}

// 1b. SAST Pattern Scan
export function scanSastPatterns(rootDir) {
  const findings = [];
  const sastRules = [
    { name: 'Dynamic eval() execution', regex: /\beval\s*\(/, severity: 'HIGH', rec: 'Remove eval() and use safe JSON/expression parsing' },
    { name: 'Dynamic Function() constructor', regex: /\bnew\s+Function\s*\(/, severity: 'HIGH', rec: 'Avoid dynamic code evaluation' },
    { name: 'dangerouslySetInnerHTML usage', regex: /dangerouslySetInnerHTML/, severity: 'MEDIUM', rec: 'Sanitize HTML or render React elements directly' },
    { name: 'Unparameterized shell exec interpolation', regex: /exec(?:Sync)?\(\s*`[^`]*\$\{/, severity: 'HIGH', rec: 'Use execFileSync with argument array instead of interpolated shell string' }
  ];

  const scanDirs = [path.join(rootDir, 'src'), path.join(rootDir, 'mobile/src'), path.join(rootDir, 'server.ts')];

  function scanFile(filePath) {
    if (filePath.includes('__tests__') || filePath.includes('.test.')) return;
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const rule of sastRules) {
        if (rule.regex.test(content)) {
          findings.push({
            file: path.relative(rootDir, filePath),
            type: rule.name,
            severity: rule.severity,
            recommendation: rule.rec
          });
        }
      }
    } catch {
      // ignore
    }
  }

  function walk(target) {
    if (!fs.existsSync(target)) return;
    const stat = fs.statSync(target);
    if (stat.isFile()) {
      scanFile(target);
      return;
    }
    for (const item of fs.readdirSync(target)) {
      if (item === 'node_modules' || item === 'dist') continue;
      const full = path.join(target, item);
      const s = fs.statSync(full);
      if (s.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx)$/.test(item)) scanFile(full);
    }
  }

  scanDirs.forEach(walk);
  return findings;
}

// 1c. Dependency Audit (npm audit --json)
export function runNpmAudit(targetDir, label) {
  if (!fs.existsSync(path.join(targetDir, 'package.json'))) {
    return { label, critical: 0, high: 0, moderate: 0, low: 0, info: 0, total: 0, status: 'SKIPPED', error: 'No package.json' };
  }
  try {
    const out = execSync('npm audit --json', { cwd: targetDir, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
    const parsed = JSON.parse(out || '{}');
    const v = parsed.metadata?.vulnerabilities || {};
    return {
      label,
      critical: v.critical || 0,
      high: v.high || 0,
      moderate: v.moderate || 0,
      low: v.low || 0,
      info: v.info || 0,
      total: v.total || 0,
      status: (v.critical || 0) === 0 && (v.high || 0) === 0 ? 'PASS' : 'FAIL',
      error: null
    };
  } catch (err) {
    try {
      const parsed = JSON.parse(err.stdout || '{}');
      const v = parsed.metadata?.vulnerabilities || {};
      return {
        label,
        critical: v.critical || 0,
        high: v.high || 0,
        moderate: v.moderate || 0,
        low: v.low || 0,
        info: v.info || 0,
        total: v.total || 0,
        status: (v.critical || 0) === 0 && (v.high || 0) === 0 ? 'PASS' : 'FAIL',
        error: null
      };
    } catch {
      return { label, critical: 0, high: 0, moderate: 0, low: 0, info: 0, total: 0, status: 'ERROR', error: err.message };
    }
  }
}

// 2. Database RLS & Function Inspection
export function auditDatabaseMigrations() {
  const migrationsDir = path.join(ROOT_DIR, 'supabase/migrations');
  if (!fs.existsSync(migrationsDir)) {
    return { hasTriggerGuard: false, hasColumnRevoke: false, hasSecurityDefiner: false, totalMigrations: 0 };
  }

  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql'));
  let hasTriggerGuard = false;
  let hasColumnRevoke = false;
  let hasSecurityDefiner = false;

  for (const file of files) {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    if (
      content.includes('guard_products_balance_stock_mutations') ||
      content.includes('guard_direct_balance_stock_mutations') ||
      content.includes('guard_direct_product_stock')
    ) {
      hasTriggerGuard = true;
    }
    if (content.includes('REVOKE UPDATE') || content.includes('REVOKE INSERT')) {
      hasColumnRevoke = true;
    }
    if (content.includes('SECURITY DEFINER')) {
      hasSecurityDefiner = true;
    }
  }

  return {
    hasTriggerGuard,
    hasColumnRevoke,
    hasSecurityDefiner,
    totalMigrations: files.length
  };
}

// 2b. Server Middleware Audit
export function auditServerSecurity() {
  const serverPath = path.join(ROOT_DIR, 'server.ts');
  if (!fs.existsSync(serverPath)) {
    return { hasHelmet: false, hasRateLimit: false, hasCors: false, hasBodyLimit: false };
  }
  const content = fs.readFileSync(serverPath, 'utf8');
  return {
    hasHelmet: content.includes('helmet('),
    hasRateLimit: content.includes('rateLimit('),
    hasCors: content.includes('cors('),
    hasBodyLimit: content.includes('express.json({ limit:')
  };
}

// 3. Generate Web Security Excel Report
export async function generateWebSecurityReport(secretFindings, sastFindings, npmAudits, serverAudit, outputPath) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'StockSmart Security Suite';
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Web Security Audit');
  ws.columns = [{ width: 28 }, { width: 18 }, { width: 32 }, { width: 42 }];

  ws.getCell('A1').value = 'StockSmart AI — Frontend & Perimeter Security Assessment';
  ws.getCell('A1').font = { size: 16, bold: true };

  const rootAudit = npmAudits.find(a => a.label === 'Web/Root') || { critical: 0, high: 0, status: 'SKIPPED' };
  const rows = [
    ['HTTP Security Headers', serverAudit.hasHelmet ? 'PASS' : 'FAIL', 'Helmet in server.ts', 'Mitigates clickjacking, MIME sniffing & protocol leaks'],
    ['Client Secret Isolation', secretFindings.length === 0 ? 'PASS' : 'FAIL', `${secretFindings.length} leaked secrets`, 'Only VITE_ anon keys in client bundles'],
    ['CORS Policy', serverAudit.hasCors ? 'PASS' : 'FAIL', 'cors() in server.ts', 'Cross-origin request policy enforced'],
    ['JSON Payload Limit', serverAudit.hasBodyLimit ? 'PASS' : 'WARN', 'express.json limit in server.ts', 'Prevents oversized payload DoS'],
    ['API Rate Limiting', serverAudit.hasRateLimit ? 'PASS' : 'FAIL', 'express-rate-limit on /api/', 'Throttles brute-force and abuse'],
    ['SAST Pattern Scan', sastFindings.length === 0 ? 'PASS' : 'WARN', `${sastFindings.length} SAST findings`, 'Checks eval, Function, dangerouslySetInnerHTML, shell exec'],
    ['Dependency Audit (Root)', rootAudit.status, `Critical: ${rootAudit.critical}, High: ${rootAudit.high}`, 'Zero Critical / Zero High policy']
  ];

  ws.getRow(3).values = ['Control Category', 'Status', 'Implementation', 'Mitigation Impact'];
  ws.getRow(3).font = { bold: true };
  rows.forEach((r, idx) => {
    ws.getRow(4 + idx).values = r;
  });

  await workbook.xlsx.writeFile(outputPath);
}

// 4. Generate Backend Security Excel Report
export async function generateBackendSecurityReport(dbAudit, serverAudit, npmAudits, outputPath) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'StockSmart Security Suite';
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Backend Security Audit');
  ws.columns = [{ width: 32 }, { width: 16 }, { width: 32 }, { width: 42 }];

  ws.getCell('A1').value = 'StockSmart AI — Backend & Database Security Assessment';
  ws.getCell('A1').font = { size: 16, bold: true };

  const mobileAudit = npmAudits.find(a => a.label === 'Mobile') || { critical: 0, high: 0, status: 'SKIPPED' };
  const rows = [
    ['Layer 1: Column Privilege Revocation', dbAudit.hasColumnRevoke ? 'PASS' : 'FAIL', 'REVOKE INSERT/UPDATE on financial columns', 'Prevents client manipulation of balances and stock'],
    ['Layer 2: Trigger Security Guards', dbAudit.hasTriggerGuard ? 'PASS' : 'FAIL', 'SECURITY INVOKER trigger functions', 'Rejects direct balance/stock mutations even if grants leak'],
    ['Atomic Stored Procedures', dbAudit.hasSecurityDefiner ? 'PASS' : 'FAIL', 'SECURITY DEFINER functions', 'Isolates high-privilege operations with explicit validation'],
    ['API Rate Limiting', serverAudit.hasRateLimit ? 'PASS' : 'FAIL', 'express-rate-limit in server.ts', 'Defends against brute-force and DDoS on /api/*'],
    ['HTTP Security Headers', serverAudit.hasHelmet ? 'PASS' : 'FAIL', 'Helmet in server.ts', 'Enforces hardened HTTP response headers'],
    ['Mobile Dependency Audit', mobileAudit.status, `Critical: ${mobileAudit.critical}, High: ${mobileAudit.high}`, 'Zero Critical / Zero High policy']
  ];

  ws.getRow(3).values = ['Control Domain', 'Audit Status', 'Enforcement Mechanism', 'Defense Value'];
  ws.getRow(3).font = { bold: true };
  rows.forEach((r, idx) => {
    ws.getRow(4 + idx).values = r;
  });

  await workbook.xlsx.writeFile(outputPath);
}

// 5. Generate Security Executive Summary & Findings Markdown
export function generateSecurityMarkdowns(secretFindings, sastFindings, npmAudits, dbAudit, serverAudit, summaryPath, findingsPath) {
  const hasCritOrHighNpm = npmAudits.some(a => a.critical > 0 || a.high > 0);
  const hasHighSast = sastFindings.some(f => f.severity === 'CRITICAL' || f.severity === 'HIGH');
  const passed =
    secretFindings.length === 0 &&
    !hasHighSast &&
    !hasCritOrHighNpm &&
    dbAudit.hasColumnRevoke &&
    dbAudit.hasTriggerGuard &&
    dbAudit.hasSecurityDefiner &&
    serverAudit.hasHelmet &&
    serverAudit.hasRateLimit;

  const { sha, branch } = getGitMeta();
  const dateStr = new Date().toISOString().substring(0, 10);

  const summaryMd = `# StockSmart AI — Security Executive Summary

**Date:** ${dateStr}  
**Branch:** \`${branch}\` | **Commit:** \`${sha}\`  
**Scope:** Frontend (React 19), Backend API (Express 4.21), Database (Supabase PostgreSQL), Mobile Client  
**Quality Gate Status:** ${passed ? 'PASSED (Zero Critical / Zero High Vulnerabilities)' : 'FAILED (Action Required)'}

---

## 1. Security Domain Evaluations

| Security Domain | Control Standard | Status | Assessment Details |
|---|---|---|---|
| **Secret Scanning** | Zero committed credentials | **${secretFindings.length === 0 ? 'PASS' : 'FAIL'}** | ${secretFindings.length} hardcoded secret/credential finding(s) detected. |
| **SAST Static Scan** | Zero Critical/High patterns | **${!hasHighSast ? 'PASS' : 'FAIL'}** | ${sastFindings.length} static pattern notice(s) detected. |
| **Dependency Audit** | Zero Critical/High CVEs | **${!hasCritOrHighNpm ? 'PASS' : 'FAIL'}** | ${npmAudits.map(a => `${a.label}: C=${a.critical}/H=${a.high}/M=${a.moderate}`).join('; ')} |
| **Database Layer 1** | PostgreSQL Column Grants | **${dbAudit.hasColumnRevoke ? 'PASS' : 'FAIL'}** | Direct client \`UPDATE\` and \`INSERT\` privileges on financial columns revoked. |
| **Database Layer 2** | \`SECURITY INVOKER\` Trigger Guards | **${dbAudit.hasTriggerGuard ? 'PASS' : 'FAIL'}** | Table-specific trigger functions reject unauthorized client mutations. |
| **Database Procedures** | \`SECURITY DEFINER\` Procedures | **${dbAudit.hasSecurityDefiner ? 'PASS' : 'FAIL'}** | Atomic sales, stock adjustments, and Khata transactions route through hardened RPCs. |
| **API Perimeter** | Helmet + CORS + Rate Limit | **${serverAudit.hasHelmet && serverAudit.hasRateLimit && serverAudit.hasCors ? 'PASS' : 'FAIL'}** | Helmet headers, CORS, JSON body limit, and \`express-rate-limit\` active on \`/api/\`. |
`;

  const allFindings = [
    ...secretFindings.map(f => ({ severity: f.severity, category: 'Secret Leak', location: f.file, detail: f.type, rec: f.recommendation })),
    ...sastFindings.map(f => ({ severity: f.severity, category: 'SAST', location: f.file, detail: f.type, rec: f.recommendation })),
    ...npmAudits.filter(a => a.total > 0).map(a => ({
      severity: a.critical > 0 ? 'Critical' : (a.high > 0 ? 'High' : (a.moderate > 0 ? 'Medium' : 'Low')),
      category: 'NPM Dependency',
      location: a.label,
      detail: `Critical=${a.critical}, High=${a.high}, Moderate=${a.moderate}, Low=${a.low}`,
      rec: 'Run npm audit fix or upgrade affected transitive packages'
    }))
  ];

  const findingsMd = `# StockSmart AI — Security Findings & Policy Gate

**Date:** ${dateStr} | **Branch:** \`${branch}\` | **Commit:** \`${sha}\`  
**Policy Gate:** Fails CI on any **Critical** or **High** secret, SAST, DB control, or \`npm audit\` finding.

## Findings Inventory

| Severity | Category | Location | Finding | Recommendation |
|---|---|---|---|---|
${allFindings.length > 0 ? allFindings.map(f => `| ${f.severity} | ${f.category} | \`${f.location}\` | ${f.detail} | ${f.rec} |`).join('\n') : '| Informational | All Scanned Controls | Workspace | Zero Critical/High/Medium findings detected | Maintain periodic dependency & secret audits |'}
`;

  fs.writeFileSync(summaryPath, summaryMd, 'utf8');
  fs.writeFileSync(findingsPath, findingsMd, 'utf8');
  return { passed, allFindings };
}

export function generateSecurityHtmlReport(allFindings, npmAudits, dbAudit, serverAudit, passed, outputPath) {
  const { sha, branch } = getGitMeta();
  const rowsHtml = allFindings.length > 0
    ? allFindings.map(f => `<tr><td><strong>${f.severity}</strong></td><td>${f.category}</td><td><code>${f.location}</code></td><td>${f.detail}</td><td>${f.rec}</td></tr>`).join('')
    : '<tr><td>Informational</td><td>All Controls</td><td>Workspace</td><td>Zero Critical/High/Medium findings detected</td><td>Continue scheduled audits</td></tr>';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>StockSmart AI — Security Audit Report</title>
  <style>
    body { margin: 0; padding: 30px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; }
    .header { border-bottom: 1px solid #334155; padding-bottom: 15px; margin-bottom: 24px; }
    .sub { color: #94a3b8; font-size: 13px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .card { background: #1e293b; border: 1px solid #334155; padding: 16px; border-radius: 10px; text-align: center; }
    .val { font-size: 24px; font-weight: 700; margin-top: 6px; }
    .lbl { font-size: 11px; text-transform: uppercase; color: #94a3b8; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border: 1px solid #334155; border-radius: 10px; overflow: hidden; }
    th, td { padding: 12px; text-align: left; border-bottom: 1px solid #334155; font-size: 13px; }
    th { background: #111827; color: #94a3b8; font-size: 11px; text-transform: uppercase; }
  </style>
</head>
<body>
  <div class="header">
    <h1>StockSmart AI — Security Audit & Vulnerability Report</h1>
    <div class="sub">Generated: ${new Date().toUTCString()} | Branch: <code>${branch}</code> | Commit: <code>${sha}</code></div>
  </div>
  <div class="grid">
    <div class="card"><div class="lbl">Security Gate</div><div class="val" style="color:${passed ? '#10b981' : '#ef4444'}">${passed ? 'PASS' : 'FAIL'}</div></div>
    <div class="card"><div class="lbl">Migrations Scanned</div><div class="val">${dbAudit.totalMigrations}</div></div>
    <div class="card"><div class="lbl">Helmet + Rate Limit</div><div class="val">${serverAudit.hasHelmet && serverAudit.hasRateLimit ? 'ACTIVE' : 'MISSING'}</div></div>
    <div class="card"><div class="lbl">NPM Audits</div><div class="val">${npmAudits.map(a => `${a.label}:${a.status}`).join(' | ')}</div></div>
  </div>
  <h2>Findings Inventory</h2>
  <table>
    <thead><tr><th>Severity</th><th>Category</th><th>Location</th><th>Detail</th><th>Recommendation</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
  fs.writeFileSync(outputPath, html, 'utf8');
}

async function main() {
  console.log('Initiating StockSmart AI Security Audit...');
  const secretFindings = scanForSecrets(ROOT_DIR);
  const sastFindings = scanSastPatterns(ROOT_DIR);
  const npmAudits = [
    runNpmAudit(ROOT_DIR, 'Web/Root'),
    runNpmAudit(path.join(ROOT_DIR, 'mobile'), 'Mobile')
  ];
  const dbAudit = auditDatabaseMigrations();
  const serverAudit = auditServerSecurity();

  const webReportPath = path.join(REPORTS_DIR, 'Web_Security_Report.xlsx');
  const backendReportPath = path.join(REPORTS_DIR, 'Backend_Security_Report.xlsx');
  const summaryMdPath = path.join(REPORTS_DIR, 'Security_Executive_Summary.md');
  const findingsMdPath = path.join(REPORTS_DIR, 'security-findings.md');
  const htmlReportPath = path.join(REPORTS_DIR, 'Security_Audit_Report.html');

  await generateWebSecurityReport(secretFindings, sastFindings, npmAudits, serverAudit, webReportPath);
  await generateBackendSecurityReport(dbAudit, serverAudit, npmAudits, backendReportPath);
  const { passed, allFindings } = generateSecurityMarkdowns(
    secretFindings, sastFindings, npmAudits, dbAudit, serverAudit, summaryMdPath, findingsMdPath
  );
  generateSecurityHtmlReport(allFindings, npmAudits, dbAudit, serverAudit, passed, htmlReportPath);

  console.log(`Security Audit Completed:
- Web Security Report: ${webReportPath}
- Backend Security Report: ${backendReportPath}
- Security Summary: ${summaryMdPath}
- Security Findings: ${findingsMdPath}
- HTML Report: ${htmlReportPath}
- Secret Findings: ${secretFindings.length}
- SAST Findings: ${sastFindings.length}
- Gate Passed: ${passed}`);

  if (!passed) {
    console.error('Security Audit Gate FAILED.');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Security Audit Failed:', err);
  process.exit(1);
});
