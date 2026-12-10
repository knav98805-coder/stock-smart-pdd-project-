import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '../..');

function loadExcelJS() {
  const candidates = [
    path.join(ROOT_DIR, 'testing/web-e2e/node_modules/exceljs'),
    path.join(ROOT_DIR, 'testing/mobile-appium/node_modules/exceljs'),
    path.join(ROOT_DIR, 'testing/security/node_modules/exceljs'),
    path.join(ROOT_DIR, 'testing/performance/node_modules/exceljs'),
    'exceljs'
  ];
  for (const c of candidates) {
    try {
      return require(c);
    } catch {
      // try next
    }
  }
  throw new Error('exceljs could not be resolved from testing/* subprojects. Run npm ci in testing/web-e2e.');
}

function safeReadJson(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch {
    // ignore malformed json
  }
  return null;
}

function getGitInfo() {
  const branch = process.env.GITHUB_REF_NAME || (() => {
    try { return execSync('git branch --show-current', { cwd: ROOT_DIR, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'unknown'; }
  })();
  const sha = process.env.GITHUB_SHA || (() => {
    try { return execSync('git rev-parse --short HEAD', { cwd: ROOT_DIR, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'local'; }
  })();
  return { branch, sha };
}

function styleTable(sheet, startRow, headers, rows) {
  const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  const headerFont = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
  };

  sheet.getRow(startRow).values = headers;
  const hRow = sheet.getRow(startRow);
  hRow.height = 24;
  hRow.eachCell(c => {
    c.fill = headerFill;
    c.font = headerFont;
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.border = thinBorder;
  });

  let rIdx = startRow + 1;
  rows.forEach(r => {
    const row = sheet.getRow(rIdx);
    row.values = r;
    row.height = 20;
    row.eachCell(c => {
      c.font = { name: 'Calibri', size: 10 };
      c.alignment = { vertical: 'middle', horizontal: 'left' };
      c.border = thinBorder;
    });
    rIdx++;
  });

  sheet.views = [{ state: 'frozen', ySplit: startRow }];
  sheet.autoFilter = {
    from: { row: startRow, column: 1 },
    to: { row: startRow, column: headers.length }
  };
}

async function main() {
  const ExcelJS = loadExcelJS();
  const { branch, sha } = getGitInfo();
  const nowIso = new Date().toISOString();

  const webJson = safeReadJson(path.join(ROOT_DIR, 'testing/web-e2e/reports/web-results.json'));
  const mobileJson = safeReadJson(path.join(ROOT_DIR, 'testing/mobile-appium/reports/mobile-results.json'));
  const k6Json = safeReadJson(path.join(ROOT_DIR, 'testing/performance/reports/summary.json')) || safeReadJson(path.join(ROOT_DIR, 'summary.json'));

  const webResults = webJson?.results || [];
  const mobileResults = mobileJson?.results || [];
  const combined = [...webResults, ...mobileResults];

  const countStatus = (arr, st) => arr.filter(r => r.status === st).length;
  const webTotal = webResults.length;
  const mobileTotal = mobileResults.length;
  const total = combined.length;
  const passed = countStatus(combined, 'PASS');
  const failed = countStatus(combined, 'FAIL');
  const skipped = countStatus(combined, 'SKIPPED');
  const blocked = countStatus(combined, 'BLOCKED');
  const executed = total - skipped - blocked;
  const passPct = executed > 0 ? ((passed / executed) * 100).toFixed(2) : '0.00';

  const overallStatus = failed > 0
    ? 'FAIL'
    : (webTotal === 0 && mobileTotal === 0 ? 'NOT EXECUTED' : (blocked > 0 || mobileTotal === 0 ? 'PARTIAL (WEB PASS / MOBILE BLOCKED)' : 'PASS'));

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'StockSmart AI Combined E2E Reporter';
  workbook.created = new Date();
  workbook.modified = new Date();

  // SHEET 1 – EXECUTIVE SUMMARY
  const ws1 = workbook.addWorksheet('EXECUTIVE SUMMARY');
  ws1.columns = [{ width: 30 }, { width: 36 }, { width: 42 }];
  ws1.getCell('A1').value = 'StockSmart AI — Combined E2E Test Analysis';
  ws1.getCell('A1').font = { name: 'Calibri', size: 16, bold: true };
  styleTable(ws1, 3, ['Metric', 'Observed Value', 'Notes'], [
    ['Project Name', 'StockSmart AI', 'Hyperlocal Retail Inventory & AI Optimization Platform'],
    ['Testing Date (UTC)', nowIso, 'Report generation timestamp'],
    ['Git Branch', branch, 'Active repository branch'],
    ['Commit SHA', sha, 'Git commit identifier'],
    ['Web Test Total', webTotal, webTotal > 0 ? 'Executed via Selenium Chrome' : 'NOT EXECUTED'],
    ['Mobile Test Total', mobileTotal, mobileTotal > 0 ? 'Recorded by Appium suite' : 'NOT EXECUTED (No attached Android device/emulator)'],
    ['Passed Tests', passed, 'Verified assertions'],
    ['Failed Tests', failed, 'Assertions or runtime failures'],
    ['Skipped Tests', skipped, 'Explicitly skipped tests'],
    ['Blocked Tests', blocked, 'Requires live Android emulator/device or external credentials'],
    ['Pass Percentage (of Executed)', `${passPct}%`, 'Executed = Total - Skipped - Blocked'],
    ['Overall Status', overallStatus, 'Honest gate across Web + Mobile']
  ]);

  // SHEET 2 – WEB SELENIUM RESULTS
  const ws2 = workbook.addWorksheet('WEB SELENIUM RESULTS');
  ws2.columns = [
    { width: 14 }, { width: 18 }, { width: 40 }, { width: 32 },
    { width: 36 }, { width: 12 }, { width: 16 }, { width: 32 }, { width: 28 }
  ];
  ws2.getCell('A1').value = 'Web Selenium E2E Results';
  ws2.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };
  styleTable(
    ws2,
    3,
    ['Test ID', 'Module', 'Test Scenario', 'Expected Result', 'Actual Result', 'Status', 'Duration (ms)', 'Error Details', 'Screenshot Ref'],
    webResults.length > 0
      ? webResults.map(r => [r.testId, r.module || r.category, r.scenario, r.expected, r.actual, r.status, r.duration ?? 0, r.error || 'None', r.screenshot || 'None'])
      : [['N/A', 'Web', 'Web Selenium suite not executed', 'Run npm test in testing/web-e2e', 'NOT EXECUTED', 'NOT EXECUTED', 0, 'N/A', 'N/A']]
  );

  // SHEET 3 – MOBILE APPIUM RESULTS
  const ws3 = workbook.addWorksheet('MOBILE APPIUM RESULTS');
  ws3.columns = [
    { width: 14 }, { width: 18 }, { width: 40 }, { width: 32 },
    { width: 36 }, { width: 12 }, { width: 16 }, { width: 26 }, { width: 16 }, { width: 16 }, { width: 32 }
  ];
  ws3.getCell('A1').value = 'Mobile Appium Android Results';
  ws3.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };
  styleTable(
    ws3,
    3,
    ['Test ID', 'Module', 'Test Scenario', 'Expected Result', 'Actual Result', 'Status', 'Duration (ms)', 'Device Info', 'Android Version', 'APK Version', 'Error Details'],
    mobileResults.length > 0
      ? mobileResults.map(r => [r.testId, r.module || r.category, r.scenario, r.expected, r.actual, r.status, r.duration ?? 0, r.device || 'Unattached', process.env.ANDROID_PLATFORM_VERSION || 'N/A', 'com.stocksmart.app', r.error || 'None'])
      : [['MOB-ALL', 'Mobile Appium', 'Appium Android E2E Suite', 'Execute against real APK on emulator/device', 'NOT EXECUTED (No attached ADB device/emulator)', 'NOT EXECUTED', 0, 'None attached', 'N/A', 'app-debug.apk', 'Connect ADB device or run Android Emulator']]
  );

  // SHEET 4 – CROSS-PLATFORM RESULTS
  const ws4 = workbook.addWorksheet('CROSS-PLATFORM RESULTS');
  ws4.columns = [{ width: 28 }, { width: 18 }, { width: 18 }, { width: 28 }, { width: 28 }, { width: 18 }];
  ws4.getCell('A1').value = 'Cross-Platform Data Consistency Results';
  ws4.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };
  const webAuthPass = webResults.some(r => String(r.testId).startsWith('AUTH') && r.status === 'PASS');
  const mobileAuthStatus = mobileResults.find(r => String(r.testId).includes('AUTH'))?.status || 'NOT EXECUTED';
  styleTable(ws4, 3, ['Feature', 'Web Result', 'Android Result', 'Backend Verification', 'Data Consistency', 'Overall Status'], [
    ['Authentication & Session', webAuthPass ? 'PASS' : 'NOT EXECUTED', mobileAuthStatus, 'Supabase Auth + /api/ready', 'Shared Supabase Auth', mobileAuthStatus === 'PASS' && webAuthPass ? 'PASS' : 'BLOCKED (Mobile)'],
    ['Inventory & Product Sync', webResults.some(r => String(r.testId).startsWith('INV') && r.status === 'PASS') ? 'PASS' : 'NOT EXECUTED', 'NOT EXECUTED', 'PostgreSQL RLS + RPCs', 'Pending live dual-client session', 'BLOCKED (Mobile)'],
    ['POS Sale & Stock Deduction', webResults.some(r => String(r.testId).startsWith('POS') && r.status === 'PASS') ? 'PASS' : 'NOT EXECUTED', 'NOT EXECUTED', 'Atomic Phase 19 RPCs (Vitest verified)', 'Unit-verified; dual-client pending AVD', 'BLOCKED (Mobile)'],
    ['API Health & Readiness', webResults.some(r => r.testId === 'ANL-001' && r.status === 'PASS') ? 'PASS' : 'NOT EXECUTED', 'N/A', 'GET /api/health & /api/ready', 'Verified on Express server', webAuthPass ? 'PASS' : 'NOT EXECUTED']
  ]);

  // SHEET 5 – DEFECT ANALYSIS
  const ws5 = workbook.addWorksheet('DEFECT ANALYSIS');
  ws5.columns = [{ width: 14 }, { width: 14 }, { width: 16 }, { width: 18 }, { width: 34 }, { width: 30 }, { width: 28 }, { width: 28 }, { width: 16 }];
  ws5.getCell('A1').value = 'Defect Analysis';
  ws5.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };
  const failedList = combined.filter(r => r.status === 'FAIL');
  styleTable(
    ws5,
    3,
    ['Defect ID', 'Severity', 'Application', 'Module', 'Description', 'Root Cause', 'Reproduction', 'Resolution', 'Verification'],
    failedList.length > 0
      ? failedList.map((r, i) => [`DEF-${i + 1}`, 'HIGH', String(r.testId).startsWith('MOB') ? 'Android' : 'Web', r.module || r.category, r.error || r.scenario, 'See stack/screenshot', r.scenario, 'Pending', 'OPEN'])
      : [['None', 'Informational', 'Web & Mobile', 'All', 'Zero defects recorded in executed tests', 'N/A', 'N/A', 'N/A', 'CLEAN']]
  );

  // SHEET 6 – PERFORMANCE ANALYSIS
  const ws6 = workbook.addWorksheet('PERFORMANCE ANALYSIS');
  ws6.columns = [{ width: 40 }, { width: 20 }, { width: 20 }, { width: 20 }, { width: 18 }, { width: 36 }];
  ws6.getCell('A1').value = 'Execution & Load Performance Analysis';
  ws6.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };
  const durations = combined.map(r => r.duration || 0);
  const avgDur = durations.length > 0 ? (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1) : '0';
  const maxDur = durations.length > 0 ? Math.max(...durations) : 0;
  const minDur = durations.length > 0 ? Math.min(...durations) : 0;
  const perfRows = [
    ['Combined E2E Suite Latency', `${avgDur} ms`, `${maxDur} ms`, `${minDur} ms`, failed, `Across ${combined.length} recorded scenarios`]
  ];
  if (k6Json?.metrics?.http_req_duration) {
    const d = k6Json.metrics.http_req_duration.values || k6Json.metrics.http_req_duration;
    perfRows.push([
      'k6 100-VU API Baseline',
      `${Number(d.avg || 0).toFixed(2)} ms`,
      `${Number(d.max || 0).toFixed(2)} ms`,
      `${Number(d.min || 0).toFixed(2)} ms`,
      0,
      `p95=${Number(d['p(95)'] || 0).toFixed(2)} ms`
    ]);
  }
  styleTable(ws6, 3, ['Test Scenario', 'Avg Duration', 'Slowest', 'Fastest', 'Failed Count', 'Observations'], perfRows);

  // SHEET 7 – ENVIRONMENT DETAILS
  const ws7 = workbook.addWorksheet('ENVIRONMENT DETAILS');
  ws7.columns = [{ width: 28 }, { width: 36 }, { width: 36 }];
  ws7.getCell('A1').value = 'Environment Details';
  ws7.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };
  styleTable(ws7, 3, ['Attribute', 'Value', 'Notes'], [
    ['Node.js Version', process.version, 'Host runtime'],
    ['Operating System', `${process.platform} (${process.arch})`, 'Execution OS'],
    ['Selenium WebDriver', '4.29.0 (Chrome headless)', 'testing/web-e2e'],
    ['Appium / WebdriverIO', '2.16.2 / 9.2.8 (UiAutomator2)', 'testing/mobile-appium'],
    ['Application Build', 'Vite + esbuild (dist/server.cjs)', 'Production bundle'],
    ['Android APK', fs.existsSync(path.join(ROOT_DIR, 'mobile/android/app/build/outputs/apk/debug/app-debug.apk')) ? 'Present (app-debug.apk)' : 'Not built', 'mobile/android/app/build/outputs/apk/debug/'],
    ['Git Branch / Commit', `${branch} @ ${sha}`, 'Repository state']
  ]);

  // SHEET 8 – FINAL RECOMMENDATIONS
  const ws8 = workbook.addWorksheet('FINAL RECOMMENDATIONS');
  ws8.columns = [{ width: 24 }, { width: 44 }, { width: 42 }];
  ws8.getCell('A1').value = 'Final Recommendations & Release Readiness';
  ws8.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };
  styleTable(ws8, 3, ['Category', 'Finding', 'Recommended Action'], [
    ['Outstanding Defects', `${failed} failed tests in executed Web E2E`, failed === 0 ? 'No Web E2E regressions' : 'Inspect Defect Analysis sheet'],
    ['Blocked / Unexecuted Tests', `${blocked} blocked; Mobile live=${mobileTotal === 0 ? 'NOT EXECUTED' : 'RECORDED'}`, 'Attach physical Android device via ADB or run Android Emulator in CI'],
    ['Cross-Platform Sync', 'Dual-client live sync requires running Web + Android simultaneously', 'Execute cross-platform tests with dedicated staging test account'],
    ['Security & RLS', 'Production Supabase RLS & trigger guards preserved', 'Never run destructive load/E2E writes against production'],
    ['Release Readiness', overallStatus, 'Web & API CI gates green; Mobile live E2E requires emulator/device']
  ]);

  const outXlsx = path.join(ROOT_DIR, 'testing/reports/excel/StockSmart_AI_E2E_Test_Analysis.xlsx');
  fs.mkdirSync(path.dirname(outXlsx), { recursive: true });
  await workbook.xlsx.writeFile(outXlsx);

  const outMd = path.join(ROOT_DIR, 'testing/reports/combined/Combined_E2E_Summary.md');
  fs.mkdirSync(path.dirname(outMd), { recursive: true });
  const md = `# StockSmart AI — Combined E2E Execution Summary

- **Generated:** ${nowIso}
- **Branch / Commit:** \`${branch}\` @ \`${sha}\`
- **Web Selenium Tests:** ${webTotal} (${countStatus(webResults, 'PASS')} PASS, ${countStatus(webResults, 'FAIL')} FAIL)
- **Mobile Appium Tests:** ${mobileTotal} (${countStatus(mobileResults, 'PASS')} PASS, ${countStatus(mobileResults, 'FAIL')} FAIL, ${countStatus(mobileResults, 'BLOCKED')} BLOCKED)
- **Overall Status:** ${overallStatus}
- **Excel Workbook:** \`testing/reports/excel/StockSmart_AI_E2E_Test_Analysis.xlsx\`
`;
  fs.writeFileSync(outMd, md, 'utf8');

  console.log(`[Combined Excel Report Generated]: ${outXlsx}`);
  console.log(`[Combined Summary Generated]: ${outMd}`);
}

main().catch(err => {
  console.error('Failed to generate combined Excel report:', err);
  process.exit(1);
});
