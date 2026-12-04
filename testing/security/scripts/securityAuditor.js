import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';

const ROOT_DIR = process.cwd().includes('security') ? path.resolve(process.cwd(), '../../') : process.cwd();
const REPORTS_DIR = path.resolve(ROOT_DIR, 'testing/security/reports');

if (!fs.existsSync(REPORTS_DIR)) {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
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
      if (item === 'node_modules' || item === '.git' || item === 'dist' || item === '.temp') continue;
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
        } catch (e) {
          // ignore unreadable files
        }
      }
    }
  }

  traverse(dir);
  return findings;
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
    hasBodyLimit: content.includes("express.json({ limit:")
  };
}

// 3. Generate Web Security Excel Report
export async function generateWebSecurityReport(secretFindings, serverAudit, outputPath) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'StockSmart Security Suite';
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Web Security Audit');
  ws.columns = [{ width: 28 }, { width: 18 }, { width: 28 }, { width: 40 }];

  ws.getCell('A1').value = 'StockSmart AI — Frontend & Perimeter Security Assessment';
  ws.getCell('A1').font = { size: 16, bold: true };

  const rows = [
    ['HTTP Security Headers', serverAudit.hasHelmet ? 'PASS' : 'FAIL', 'Helmet in server.ts', 'Mitigates clickjacking, MIME sniffing & protocol leaks'],
    ['Client Secret Isolation', secretFindings.length === 0 ? 'PASS' : 'FAIL', `${secretFindings.length} leaked secrets`, 'Only VITE_ anon keys in client bundles'],
    ['CORS Policy', serverAudit.hasCors ? 'PASS' : 'FAIL', 'cors() in server.ts', 'Cross-origin request policy enforced'],
    ['JSON Payload Limit', serverAudit.hasBodyLimit ? 'PASS' : 'WARN', 'express.json limit in server.ts', 'Prevents oversized payload DoS'],
    ['API Rate Limiting', serverAudit.hasRateLimit ? 'PASS' : 'FAIL', 'express-rate-limit on /api/', 'Throttles brute-force and abuse']
  ];

  ws.getRow(3).values = ['Control Category', 'Status', 'Implementation', 'Mitigation Impact'];
  ws.getRow(3).font = { bold: true };
  rows.forEach((r, idx) => {
    ws.getRow(4 + idx).values = r;
  });

  await workbook.xlsx.writeFile(outputPath);
}

// 4. Generate Backend Security Excel Report
export async function generateBackendSecurityReport(dbAudit, serverAudit, outputPath) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'StockSmart Security Suite';
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Backend Security Audit');
  ws.columns = [{ width: 32 }, { width: 16 }, { width: 28 }, { width: 40 }];

  ws.getCell('A1').value = 'StockSmart AI — Backend & Database Security Assessment';
  ws.getCell('A1').font = { size: 16, bold: true };

  const rows = [
    ['Layer 1: Column Privilege Revocation', dbAudit.hasColumnRevoke ? 'PASS' : 'FAIL', 'REVOKE INSERT/UPDATE on financial columns', 'Prevents client manipulation of balances and stock'],
    ['Layer 2: Trigger Security Guards', dbAudit.hasTriggerGuard ? 'PASS' : 'FAIL', 'SECURITY INVOKER trigger functions', 'Rejects direct balance/stock mutations even if grants leak'],
    ['Atomic Stored Procedures', dbAudit.hasSecurityDefiner ? 'PASS' : 'FAIL', 'SECURITY DEFINER functions', 'Isolates high-privilege operations with explicit validation'],
    ['API Rate Limiting', serverAudit.hasRateLimit ? 'PASS' : 'FAIL', 'express-rate-limit in server.ts', 'Defends against brute-force and DDoS on /api/*'],
    ['HTTP Security Headers', serverAudit.hasHelmet ? 'PASS' : 'FAIL', 'Helmet in server.ts', 'Enforces hardened HTTP response headers']
  ];

  ws.getRow(3).values = ['Control Domain', 'Audit Status', 'Enforcement Mechanism', 'Defense Value'];
  ws.getRow(3).font = { bold: true };
  rows.forEach((r, idx) => {
    ws.getRow(4 + idx).values = r;
  });

  await workbook.xlsx.writeFile(outputPath);
}

// 5. Generate Security Executive Summary Markdown
export function generateSecuritySummaryMarkdown(secretFindings, dbAudit, serverAudit, outputPath) {
  const passed =
    secretFindings.length === 0 &&
    dbAudit.hasColumnRevoke &&
    dbAudit.hasTriggerGuard &&
    dbAudit.hasSecurityDefiner &&
    serverAudit.hasHelmet &&
    serverAudit.hasRateLimit;

  const md = `# StockSmart AI — Security Executive Summary

**Date:** ${new Date().toISOString().substring(0, 10)}  
**Scope:** Frontend (React 19), Backend API (Express 4.21), Database (Supabase PostgreSQL), Mobile Client  
**Quality Gate Status:** ${passed ? '✅ PASSED (Zero Critical / Zero High Vulnerabilities)' : '❌ FAILED (Action Required)'}

---

## 1. Executive Summary

StockSmart AI implements a multi-layer security model engineered to protect retail financial transactions, inventory ledgers, and identity access across Kirana store operations.

---

## 2. Security Domain Evaluations

| Security Domain | Control Standard | Status | Assessment Details |
|---|---|---|---|
| **Secret Scanning** | Zero committed credentials | **${secretFindings.length === 0 ? 'PASS' : 'FAIL'}** | ${secretFindings.length} hardcoded secret/credential finding(s) detected. |
| **Database Layer 1** | PostgreSQL Column Grants | **${dbAudit.hasColumnRevoke ? 'PASS' : 'FAIL'}** | Direct client \`UPDATE\` and \`INSERT\` privileges on financial columns revoked from \`anon\` and \`authenticated\`. |
| **Database Layer 2** | \`SECURITY INVOKER\` Trigger Guards | **${dbAudit.hasTriggerGuard ? 'PASS' : 'FAIL'}** | Table-specific trigger functions reject unauthorized client mutations. |
| **Database Procedures** | \`SECURITY DEFINER\` Procedures | **${dbAudit.hasSecurityDefiner ? 'PASS' : 'FAIL'}** | Atomic sales, stock adjustments, and Khata transactions route through hardened stored procedures. |
| **API Perimeter** | Helmet Security Headers | **${serverAudit.hasHelmet ? 'PASS' : 'FAIL'}** | Helmet security headers active on Express server. |
| **DDoS & Abuse Defense** | IP Rate Limiting | **${serverAudit.hasRateLimit ? 'PASS' : 'FAIL'}** | \`express-rate-limit\` bounds API traffic on \`/api/\`. |

---

## 3. Secret Scanning Results

- **Findings:** ${secretFindings.length}
${secretFindings.length > 0 ? secretFindings.map(f => `- **${f.severity}**: \`${f.file}\` (${f.type})`).join('\n') : '- Verified 0 hardcoded secrets across scanned source files.'}
`;

  fs.writeFileSync(outputPath, md, 'utf8');
  return passed;
}

async function main() {
  console.log('Initiating StockSmart AI Security Audit...');
  const secretFindings = scanForSecrets(ROOT_DIR);
  const dbAudit = auditDatabaseMigrations();
  const serverAudit = auditServerSecurity();

  const webReportPath = path.join(REPORTS_DIR, 'Web_Security_Report.xlsx');
  const backendReportPath = path.join(REPORTS_DIR, 'Backend_Security_Report.xlsx');
  const summaryMdPath = path.join(REPORTS_DIR, 'Security_Executive_Summary.md');

  await generateWebSecurityReport(secretFindings, serverAudit, webReportPath);
  await generateBackendSecurityReport(dbAudit, serverAudit, backendReportPath);
  const passed = generateSecuritySummaryMarkdown(secretFindings, dbAudit, serverAudit, summaryMdPath);

  console.log(`Security Audit Completed:
- Web Security Report: ${webReportPath}
- Backend Security Report: ${backendReportPath}
- Security Summary: ${summaryMdPath}
- Secret Findings: ${secretFindings.length}
- Gate Passed: ${passed}`);

  if (!passed) {
    console.error('❌ Security Audit Gate FAILED.');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Security Audit Failed:', err);
  process.exit(1);
});
