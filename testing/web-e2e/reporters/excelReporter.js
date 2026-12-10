import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';
import config from '../selenium.config.js';

export class SeleniumExcelReporter {
  constructor() {
    this.results = [];
    this.startTime = Date.now();
  }

  recordTestResult(testData) {
    this.results.push({
      testId: testData.testId || `TC-${this.results.length + 1}`,
      category: testData.category || 'General',
      module: testData.module || 'Web',
      scenario: testData.scenario || testData.title,
      expected: testData.expected || 'Assertion passes',
      actual: testData.actual || (testData.status === 'PASS' ? 'Assertion verified successfully' : testData.error),
      status: testData.status || 'PASS',
      duration: testData.duration || 0,
      timestamp: new Date().toISOString(),
      error: testData.error || null,
      stack: testData.stack || null,
      screenshot: testData.screenshot || null
    });
  }

  async generateReport(outputPath = config.paths.excelReport) {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'StockSmart AI Selenium Automation';
    workbook.created = new Date();
    workbook.modified = new Date();

    const totalTests = this.results.length;
    const passedTests = this.results.filter(r => r.status === 'PASS').length;
    const failedTests = this.results.filter(r => r.status === 'FAIL').length;
    const skippedTests = this.results.filter(r => r.status === 'SKIPPED' || r.status === 'BLOCKED').length;
    const passPercentage = totalTests > 0 ? ((passedTests / totalTests) * 100).toFixed(2) : '0.00';
    const failPercentage = totalTests > 0 ? ((failedTests / totalTests) * 100).toFixed(2) : '0.00';
    const totalDuration = this.results.reduce((acc, r) => acc + (r.duration || 0), 0);
    const avgDuration = totalTests > 0 ? (totalDuration / totalTests).toFixed(2) : '0';

    const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }; // Slate 800
    const headerFont = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    const thinBorder = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
    };

    const styleTable = (sheet, startRow, headers, rows) => {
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
    };

    // =========================================================================
    // Worksheet 1: Executive Summary
    // =========================================================================
    const ws1 = workbook.addWorksheet('Executive Summary');
    ws1.columns = [{ width: 28 }, { width: 32 }, { width: 30 }];
    ws1.getCell('A1').value = 'StockSmart AI — Selenium Web E2E Executive Summary';
    ws1.getCell('A1').font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FF0F172A' } };
    ws1.getCell('A2').value = `Executed on ${new Date().toISOString()} | Target: ${config.baseUrl}`;
    ws1.getCell('A2').font = { name: 'Calibri', size: 11, italic: true, color: { argb: 'FF64748B' } };

    const summaryRows = [
      ['Total Tests Executed', totalTests, 'Full test scenario count'],
      ['Passed Tests', passedTests, 'Verified functional assertions'],
      ['Failed Tests', failedTests, 'Defect review required'],
      ['Skipped / Blocked Tests', skippedTests, 'Pending environment or mock dependencies'],
      ['Pass Percentage', `${passPercentage}%`, 'Target: >= 95%'],
      ['Failure Percentage', `${failPercentage}%`, 'Defect tolerance rate'],
      ['Total Execution Time', `${(totalDuration / 1000).toFixed(2)} s`, 'Cumulative test execution time'],
      ['Average Test Duration', `${avgDuration} ms`, 'Per-test response latency'],
      ['Browser Engine', `${config.browser.toUpperCase()} (Headless=${config.headless})`, 'Selenium execution client'],
      ['Quality Gate Status', failedTests === 0 ? 'PASS' : 'FAIL', failedTests === 0 ? 'Quality gate satisfied' : 'Defects encountered']
    ];
    styleTable(ws1, 4, ['Metric', 'Observed Value', 'Description'], summaryRows);

    // =========================================================================
    // Worksheet 2: Test Case Details
    // =========================================================================
    const ws2 = workbook.addWorksheet('Test Case Details');
    ws2.columns = [
      { width: 14 }, { width: 18 }, { width: 16 }, { width: 38 },
      { width: 30 }, { width: 35 }, { width: 14 }, { width: 14 }, { width: 24 }
    ];
    ws2.getCell('A1').value = 'StockSmart AI — Comprehensive Test Case Details';
    ws2.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };

    const inventoryRows = this.results.map(r => [
      r.testId, r.category, r.module, r.scenario,
      r.expected, r.actual, r.status, `${r.duration} ms`, r.timestamp
    ]);
    styleTable(ws2, 3, [
      'Test ID', 'Category', 'Module', 'Test Scenario',
      'Expected Result', 'Actual Result', 'Status', 'Duration', 'Timestamp'
    ], inventoryRows);

    // =========================================================================
    // Worksheet 3: Module-wise Analysis
    // =========================================================================
    const ws3 = workbook.addWorksheet('Module-wise Analysis');
    ws3.columns = [{ width: 24 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 16 }];
    ws3.getCell('A1').value = 'StockSmart AI — Module-wise Pass/Fail Analysis';
    ws3.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };

    const modules = [...new Set(this.results.map(r => r.module || r.category))];
    const moduleRows = modules.map(mod => {
      const inMod = this.results.filter(r => (r.module || r.category) === mod);
      const passed = inMod.filter(r => r.status === 'PASS').length;
      const failed = inMod.filter(r => r.status === 'FAIL').length;
      const skipped = inMod.filter(r => r.status === 'SKIPPED' || r.status === 'BLOCKED').length;
      const passPct = inMod.length > 0 ? ((passed / inMod.length) * 100).toFixed(1) : '0.0';
      return [mod, inMod.length, passed, failed, skipped, `${passPct}%`];
    });
    styleTable(ws3, 3, ['Module', 'Total Tests', 'Passed', 'Failed', 'Skipped', 'Pass Rate'], moduleRows);

    // =========================================================================
    // Worksheet 4: Pass/Fail Distribution
    // =========================================================================
    const ws4 = workbook.addWorksheet('Pass-Fail Distribution');
    ws4.columns = [{ width: 22 }, { width: 16 }, { width: 18 }, { width: 35 }];
    ws4.getCell('A1').value = 'StockSmart AI — Overall Pass/Fail Status Distribution';
    ws4.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };

    const distRows = [
      ['PASS', passedTests, `${passPercentage}%`, 'Tests executed with expected assertion outcomes'],
      ['FAIL', failedTests, `${failPercentage}%`, 'Tests rejected by assertion or runtime error'],
      ['SKIPPED / BLOCKED', skippedTests, `${totalTests > 0 ? ((skippedTests / totalTests) * 100).toFixed(2) : '0.00'}%`, 'Tests bypassed due to external environment blockers'],
      ['TOTAL', totalTests, '100.00%', 'Total scheduled test executions']
    ];
    styleTable(ws4, 3, ['Result Status', 'Test Count', 'Percentage', 'Operational Classification'], distRows);

    // =========================================================================
    // Worksheet 5: Execution Time Analysis
    // =========================================================================
    const ws5 = workbook.addWorksheet('Execution Time Analysis');
    ws5.columns = [{ width: 14 }, { width: 40 }, { width: 24 }, { width: 18 }, { width: 20 }];
    ws5.getCell('A1').value = 'StockSmart AI — Execution Latency & Performance Breakdown';
    ws5.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };

    const sortedByDuration = [...this.results].sort((a, b) => (b.duration || 0) - (a.duration || 0));
    const timeRows = sortedByDuration.map(r => [
      r.testId, r.scenario, r.timestamp, `${r.duration} ms`, r.duration > 3000 ? 'Slow (>3s)' : (r.duration > 1000 ? 'Moderate' : 'Fast (<1s)')
    ]);
    styleTable(ws5, 3, ['Test ID', 'Test Name', 'Timestamp', 'Execution Duration', 'Latency Tier'], timeRows);

    // =========================================================================
    // Worksheet 6: Defect Analysis
    // =========================================================================
    const ws6 = workbook.addWorksheet('Defect Analysis');
    ws6.columns = [{ width: 20 }, { width: 24 }, { width: 20 }, { width: 35 }, { width: 35 }];
    ws6.getCell('A1').value = 'StockSmart AI — Defect Root Cause & Triage Categorization';
    ws6.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };

    const defectRows = this.results.filter(r => r.status === 'FAIL').map(r => [
      'UI Assertion', 'Selector / State Mismatch', r.module,
      r.error || 'Assertion failed', 'Verify DOM attribute or async state transition'
    ]);
    styleTable(ws6, 3, [
      'Failure Category', 'Error Type', 'Affected Module',
      'Failure Description', 'Suggested Investigation'
    ], defectRows.length > 0 ? defectRows : [['N/A', 'No Defects', 'All Modules', 'Zero failures encountered during execution', 'No action needed']]);

    // =========================================================================
    // Worksheet 7: Failed Test Details
    // =========================================================================
    const ws7 = workbook.addWorksheet('Failed Test Details');
    ws7.columns = [
      { width: 14 }, { width: 32 }, { width: 18 }, { width: 25 },
      { width: 35 }, { width: 45 }, { width: 25 }
    ];
    ws7.getCell('A1').value = 'StockSmart AI — Detailed Defect Inventory & Traces';
    ws7.getCell('A1').font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFB91C1C' } };

    const failedRows = this.results.filter(r => r.status === 'FAIL').map(r => [
      r.testId, r.scenario, r.category, 'AssertionError / ElementTimeout',
      r.error || 'N/A', (r.stack || '').substring(0, 300), r.screenshot || 'None'
    ]);
    styleTable(ws7, 3, [
      'Test ID', 'Test Scenario', 'Category', 'Failure Reason',
      'Error Message', 'Stack Trace', 'Screenshot Reference'
    ], failedRows.length > 0 ? failedRows : [['None', 'No failed tests', 'All', 'N/A', 'N/A', 'N/A', 'N/A']]);

    // =========================================================================
    // Worksheet 8: Browser and Environment Details
    // =========================================================================
    const ws8 = workbook.addWorksheet('Browser & Environment Details');
    ws8.columns = [{ width: 28 }, { width: 35 }, { width: 30 }];
    ws8.getCell('A1').value = 'StockSmart AI — Test Execution Host & Browser Environment';
    ws8.getCell('A1').font = { name: 'Calibri', size: 15, bold: true };

    const browserRows = [
      ['Target Browser Engine', config.browser.toUpperCase(), 'Chrome WebDriver'],
      ['Headless Mode Active', config.headless ? 'Enabled (--headless=new)' : 'Disabled (Windowed UI)', 'Display Configuration'],
      ['Base Application URL', config.baseUrl, 'Target Application Host'],
      ['Explicit Wait Timeout', `${config.timeouts.explicitWait} ms`, 'Element Synchronization Window'],
      ['Page Load Timeout', `${config.timeouts.pageLoad} ms`, 'Navigation Timeout Window'],
      ['Host Node Version', process.version, 'Node.js Execution Runtime'],
      ['Operating System Platform', `${process.platform} (${process.arch})`, 'OS Architecture'],
      ['Execution Timestamp', new Date().toISOString(), 'Report Timestamp']
    ];
    styleTable(ws8, 3, ['Environment Attribute', 'Configured Value', 'Operational Note'], browserRows);

    const tmpPath = `${outputPath}.tmp-${process.pid}.xlsx`;
    await workbook.xlsx.writeFile(tmpPath);
    fs.renameSync(tmpPath, outputPath);
    const jsonPath = path.join(dir, 'web-results.json');
    fs.writeFileSync(jsonPath, JSON.stringify({ generatedAt: new Date().toISOString(), baseUrl: config.baseUrl, browser: config.browser, headless: config.headless, results: this.results }, null, 2));
    console.log(`[Excel Report Generated]: ${outputPath}`);
    return outputPath;
  }
}

export const excelReporter = new SeleniumExcelReporter();
export default excelReporter;
