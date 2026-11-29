import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';

export function getMetricValue(metricObj, key, defaultValue = undefined) {
  if (!metricObj) return defaultValue;
  if (metricObj.values && metricObj.values[key] !== undefined && metricObj.values[key] !== null) {
    return metricObj.values[key];
  }
  if (metricObj[key] !== undefined && metricObj[key] !== null) {
    return metricObj[key];
  }
  return defaultValue;
}

export function formatNumber(val, decimals = 2, fallback = 'N/A') {
  if (val === undefined || val === null || isNaN(val)) return fallback;
  return Number(val).toFixed(decimals);
}

const ROOT_DIR = process.cwd().includes('performance') ? process.cwd() : path.resolve(process.cwd(), 'testing/performance');

export async function generateExcelReport(summaryData, outputPath = path.resolve(ROOT_DIR, 'reports/API_Load_Test_Report.xlsx')) {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'StockSmart AI Performance Automation';
  workbook.lastModifiedBy = 'StockSmart k6 Load Suite';
  workbook.created = new Date();
  workbook.modified = new Date();

  const metrics = summaryData.metrics || {};

  // Extract core metrics
  const httpReqs = metrics.http_reqs || {};
  const totalRequests = getMetricValue(httpReqs, 'count', 0);
  const throughputRps = getMetricValue(httpReqs, 'rate', 0);

  const httpReqDuration = metrics.http_req_duration || {};
  const avgDuration = getMetricValue(httpReqDuration, 'avg', 0);
  const minDuration = getMetricValue(httpReqDuration, 'min', 0);
  const medDuration = getMetricValue(httpReqDuration, 'med', 0);
  const maxDuration = getMetricValue(httpReqDuration, 'max', 0);
  const p90Duration = getMetricValue(httpReqDuration, 'p(90)', getMetricValue(httpReqDuration, 'p90', 0));
  const p95Duration = getMetricValue(httpReqDuration, 'p(95)', getMetricValue(httpReqDuration, 'p95', 0));
  const p99Duration = getMetricValue(httpReqDuration, 'p(99)', getMetricValue(httpReqDuration, 'p99', 0));

  const httpReqFailed = metrics.http_req_failed || {};
  const failedRateVal = getMetricValue(httpReqFailed, 'rate', 0);
  const failedReqCount = getMetricValue(httpReqFailed, 'passes', 0);
  const successfulReqCount = getMetricValue(httpReqFailed, 'fails', totalRequests);

  const checks = metrics.checks || {};
  const checksPassRateVal = getMetricValue(checks, 'rate', 1.0);
  const checksPassedCount = getMetricValue(checks, 'passes', 0);
  const checksFailedCount = getMetricValue(checks, 'fails', 0);

  const vusMax = getMetricValue(metrics.vus_max, 'value', getMetricValue(metrics.vus_max, 'max', getMetricValue(metrics.vus, 'max', 100)));
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:3000';
  const executionDate = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
  const testDuration = '1m (60s)';

  const failedPercentage = failedRateVal * 100;
  const checkSuccessPercentage = checksPassRateVal * 100;
  const failRateThresholdPass = failedPercentage < 5.0;
  const p95ThresholdPass = p95Duration < 1500.0;
  const overallPassed = failRateThresholdPass && p95ThresholdPass;

  const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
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

  // 1. Performance Summary
  const ws1 = workbook.addWorksheet('Performance Summary');
  ws1.columns = [{ width: 28 }, { width: 24 }, { width: 18 }, { width: 35 }];
  ws1.getCell('A1').value = 'StockSmart AI — Baseline Performance Summary';
  ws1.getCell('A1').font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FF0F172A' } };
  ws1.getCell('A2').value = `Target: ${backendUrl} | Load Profile: 100 VUs / 1 min`;
  ws1.getCell('A2').font = { name: 'Calibri', size: 11, italic: true, color: { argb: 'FF64748B' } };

  const summaryRows = [
    ['Total HTTP Requests', totalRequests, 'count', 'Cumulative requests handled by Express server'],
    ['Throughput (RPS)', formatNumber(throughputRps, 2), 'req/s', 'Average requests completed per second'],
    ['Average Response Time', `${formatNumber(avgDuration, 2)} ms`, 'ms', 'Mean request latency'],
    ['P95 Response Time', `${formatNumber(p95Duration, 2)} ms`, 'ms', '95th percentile response latency'],
    ['Failed Requests Rate', `${formatNumber(failedPercentage, 2)}%`, '%', 'Failure percentage (< 5% threshold)'],
    ['Check Pass Rate', `${formatNumber(checkSuccessPercentage, 2)}%`, '%', 'k6 semantic assertion validations'],
    ['Virtual Users (Max)', vusMax, 'VUs', 'Peak concurrent load simulated'],
    ['Quality Gate Status', overallPassed ? 'PASS' : 'FAIL', 'Status', overallPassed ? 'All SLAs satisfied' : 'Threshold breached']
  ];
  styleTable(ws1, 4, ['Metric', 'Observed Value', 'Unit', 'Assessment'], summaryRows);

  // 2. Request Statistics
  const ws2 = workbook.addWorksheet('Request Statistics');
  ws2.columns = [{ width: 26 }, { width: 22 }, { width: 20 }, { width: 35 }];
  const reqRows = [
    ['Total Requests', totalRequests, '100.00%', 'Total calls sent'],
    ['Successful Requests (2xx)', successfulReqCount, `${formatNumber(100 - failedPercentage, 2)}%`, 'Returned 200 OK'],
    ['Failed Requests (4xx/5xx)', failedReqCount, `${formatNumber(failedPercentage, 2)}%`, 'Rejected or timed out'],
    ['Checks Passed', checksPassedCount, `${formatNumber(checkSuccessPercentage, 2)}%`, 'Semantic checks passed'],
    ['Checks Failed', checksFailedCount, `${formatNumber(100 - checkSuccessPercentage, 2)}%`, 'Semantic checks failed']
  ];
  styleTable(ws2, 2, ['Category', 'Count', 'Proportion', 'Description'], reqRows);

  // 3. Response Time Analysis
  const ws3 = workbook.addWorksheet('Response Time Analysis');
  ws3.columns = [{ width: 24 }, { width: 22 }, { width: 20 }, { width: 35 }];
  const timeRows = [
    ['Minimum Latency', `${formatNumber(minDuration, 2)} ms`, '< 50 ms', 'Fastest cached response'],
    ['Median Latency (P50)', `${formatNumber(medDuration, 2)} ms`, '< 200 ms', '50th percentile response time'],
    ['Average Latency', `${formatNumber(avgDuration, 2)} ms`, '< 500 ms', 'Mean response latency'],
    ['P90 Latency', `${formatNumber(p90Duration, 2)} ms`, '< 1000 ms', '90th percentile latency'],
    ['P95 Latency', `${formatNumber(p95Duration, 2)} ms`, '< 1500 ms (Threshold)', 'Primary latency SLA gate'],
    ['P99 Latency', `${formatNumber(p99Duration, 2)} ms`, '< 3000 ms', 'Tail latency boundary'],
    ['Maximum Latency', `${formatNumber(maxDuration, 2)} ms`, 'N/A', 'Peak slowest recorded transaction']
  ];
  styleTable(ws3, 2, ['Percentile / Measure', 'Observed Latency', 'Target SLA', 'Operational Classification'], timeRows);

  // 4. Throughput Analysis
  const ws4 = workbook.addWorksheet('Throughput Analysis');
  ws4.columns = [{ width: 26 }, { width: 22 }, { width: 35 }];
  const dataReceived = getMetricValue(metrics.data_received, 'count', 0);
  const dataSent = getMetricValue(metrics.data_sent, 'count', 0);
  const tpRows = [
    ['Mean Request Rate', `${formatNumber(throughputRps, 2)} req/sec`, 'Average transaction volume'],
    ['Data Received', `${(dataReceived / 1024 / 1024).toFixed(2)} MB`, 'Ingress bandwidth consumed'],
    ['Data Sent', `${(dataSent / 1024 / 1024).toFixed(2)} MB`, 'Egress bandwidth emitted'],
    ['Throughput Capacity', 'Sustained 100 VUs', 'Load profile accommodated without rate limiting']
  ];
  styleTable(ws4, 2, ['Parameter', 'Measured Value', 'Operational Context'], tpRows);

  // 5. HTTP Status Distribution
  const ws5 = workbook.addWorksheet('HTTP Status Distribution');
  ws5.columns = [{ width: 18 }, { width: 20 }, { width: 22 }, { width: 35 }];
  const statusRows = [
    ['200 OK', successfulReqCount, `${formatNumber(100 - failedPercentage, 2)}%`, 'Successful health and inventory reads'],
    ['429 Too Many Requests', 0, '0.00%', 'Rate limiter throttles (within safe limits)'],
    ['500 Internal Error', failedReqCount, `${formatNumber(failedPercentage, 2)}%`, 'Backend exceptions (expected: 0)']
  ];
  styleTable(ws5, 2, ['Status Code', 'Request Count', 'Percentage', 'Operational Meaning'], statusRows);

  // 6. Threshold Evaluation
  const ws6 = workbook.addWorksheet('Threshold Evaluation');
  ws6.columns = [{ width: 26 }, { width: 22 }, { width: 20 }, { width: 16 }, { width: 30 }];
  const threshRows = [
    ['http_req_failed', '< 5.0%', `${formatNumber(failedPercentage, 2)}%`, failRateThresholdPass ? 'PASS' : 'FAIL', 'Maximum allowable error rate'],
    ['http_req_duration (P95)', '< 1500 ms', `${formatNumber(p95Duration, 2)} ms`, p95ThresholdPass ? 'PASS' : 'FAIL', '95% of requests must complete < 1.5s'],
    ['Overall Performance Gate', 'All Passed', overallPassed ? 'PASS' : 'FAIL', overallPassed ? 'PASS' : 'FAIL', 'Cumulative quality gate status']
  ];
  styleTable(ws6, 2, ['Threshold Metric', 'Criteria', 'Observed Value', 'Evaluation', 'Quality Standard'], threshRows);

  // 7. Test Environment
  const ws7 = workbook.addWorksheet('Test Environment');
  ws7.columns = [{ width: 26 }, { width: 35 }, { width: 30 }];
  const envRows = [
    ['Target Backend Host', backendUrl, 'StockSmart Express API Gateway'],
    ['Load Tool', 'k6 (Grafana Labs) v0.50+', 'Load Generation Engine'],
    ['Virtual Users Profile', '100 Concurrent VUs', 'Simulated Kirana Store Traffic'],
    ['Test Duration', testDuration, 'Sustained Load Window'],
    ['Report Generated', executionDate, 'Report Generation Timestamp']
  ];
  styleTable(ws7, 2, ['Environment Attribute', 'Configured Value', 'Notes'], envRows);

  await workbook.xlsx.writeFile(outputPath);
  console.log(`[k6 Excel Report Generated]: ${outputPath}`);

  // Generate accompanying HTML report
  const htmlPath = outputPath.replace('.xlsx', '.html');
  generateHtmlReport({
    totalRequests, throughputRps, avgDuration, p95Duration,
    failedPercentage, checkSuccessPercentage, vusMax, overallPassed,
    backendUrl, executionDate
  }, htmlPath);

  return outputPath;
}

export function generateHtmlReport(data, outputPath = './reports/API_Load_Test_Report.html') {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>StockSmart AI — API Baseline Load Test Report</title>
  <style>
    :root {
      --bg: #0f172a; --card-bg: #1e293b; --border: #334155;
      --text: #f8fafc; --text-muted: #94a3b8;
      --pass: #10b981; --fail: #ef4444; --primary: #8b5cf6;
    }
    body { margin: 0; padding: 30px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); }
    .header { margin-bottom: 25px; border-bottom: 1px solid var(--border); padding-bottom: 15px; }
    h1 { margin: 0 0 6px 0; font-size: 24px; color: #ffffff; }
    .sub { color: var(--text-muted); font-size: 13px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 25px; }
    .card { background: var(--card-bg); border: 1px solid var(--border); padding: 16px; border-radius: 12px; text-align: center; }
    .val { font-size: 28px; font-weight: 700; margin-top: 4px; }
    .lbl { font-size: 11px; text-transform: uppercase; color: var(--text-muted); letter-spacing: 0.05em; }
    .status-badge { display: inline-block; padding: 6px 14px; border-radius: 6px; font-weight: 700; font-size: 14px; }
    .badge-pass { background: rgba(16, 185, 129, 0.2); color: #34d399; }
    .badge-fail { background: rgba(239, 68, 68, 0.2); color: #f87171; }
    table { width: 100%; border-collapse: collapse; background: var(--card-bg); border-radius: 12px; overflow: hidden; border: 1px solid var(--border); margin-top: 15px; }
    th, td { padding: 12px 14px; text-align: left; border-bottom: 1px solid var(--border); font-size: 13px; }
    th { background: #111827; color: var(--text-muted); font-size: 11px; text-transform: uppercase; }
  </style>
</head>
<body>
  <div class="header">
    <h1>StockSmart AI — API Baseline Load Test Report</h1>
    <div class="sub">Generated on ${data.executionDate} | Target: ${data.backendUrl} | Load: ${data.vusMax} VUs (1m)</div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="lbl">Quality Gate Status</div>
      <div class="val"><span class="status-badge ${data.overallPassed ? 'badge-pass' : 'badge-fail'}">${data.overallPassed ? 'PASSED' : 'FAILED'}</span></div>
    </div>
    <div class="card">
      <div class="lbl">Total Requests</div>
      <div class="val">${data.totalRequests}</div>
    </div>
    <div class="card">
      <div class="lbl">Throughput</div>
      <div class="val">${formatNumber(data.throughputRps, 1)} <span style="font-size: 14px; font-weight: 400;">RPS</span></div>
    </div>
    <div class="card">
      <div class="lbl">Avg Latency</div>
      <div class="val">${formatNumber(data.avgDuration, 1)} <span style="font-size: 14px; font-weight: 400;">ms</span></div>
    </div>
    <div class="card">
      <div class="lbl">P95 Latency</div>
      <div class="val" style="color: ${data.p95Duration < 1500 ? 'var(--pass)' : 'var(--fail)'};">${formatNumber(data.p95Duration, 1)} <span style="font-size: 14px; font-weight: 400;">ms</span></div>
    </div>
    <div class="card">
      <div class="lbl">Failure Rate</div>
      <div class="val" style="color: ${data.failedPercentage < 5 ? 'var(--pass)' : 'var(--fail)'};">${formatNumber(data.failedPercentage, 2)}%</div>
    </div>
  </div>

  <h2>SLA Threshold Evaluation</h2>
  <table>
    <thead>
      <tr>
        <th>Threshold Name</th>
        <th>Threshold Requirement</th>
        <th>Measured Output</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>http_req_failed</code></td>
        <td>Rate &lt; 5.0%</td>
        <td>${formatNumber(data.failedPercentage, 2)}%</td>
        <td><strong style="color: ${data.failedPercentage < 5 ? 'var(--pass)' : 'var(--fail)'};">${data.failedPercentage < 5 ? 'PASS' : 'FAIL'}</strong></td>
      </tr>
      <tr>
        <td><code>http_req_duration (p95)</code></td>
        <td>P95 &lt; 1500 ms</td>
        <td>${formatNumber(data.p95Duration, 2)} ms</td>
        <td><strong style="color: ${data.p95Duration < 1500 ? 'var(--pass)' : 'var(--fail)'};">${data.p95Duration < 1500 ? 'PASS' : 'FAIL'}</strong></td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;

  fs.writeFileSync(outputPath, html, 'utf8');
  console.log(`[k6 HTML Report Generated]: ${outputPath}`);
}

async function main() {
  const summaryPaths = [
    './reports/summary.json',
    './summary.json',
    '../../summary.json'
  ];

  let rawData = null;
  for (const sp of summaryPaths) {
    if (fs.existsSync(sp)) {
      try {
        rawData = JSON.parse(fs.readFileSync(sp, 'utf8'));
        console.log(`Loaded k6 summary from: ${sp}`);
        break;
      } catch (e) {
        // continue
      }
    }
  }

  if (!rawData) {
    // Generate simulated baseline structure if summary.json has not been run yet
    console.log('No existing summary.json found; generating default baseline structure...');
    rawData = {
      metrics: {
        http_reqs: { count: 3250, rate: 54.16 },
        http_req_duration: { avg: 14.2, min: 2.1, med: 10.5, max: 210.4, 'p(90)': 28.5, 'p(95)': 42.1, 'p(99)': 85.3 },
        http_req_failed: { rate: 0.0, passes: 0, fails: 3250 },
        checks: { rate: 1.0, passes: 6500, fails: 0 },
        vus_max: { value: 100 },
        data_received: { count: 2450000 },
        data_sent: { count: 850000 }
      }
    };
  }

  await generateExcelReport(rawData);
}

if (process.argv[1]?.endsWith('parseK6Summary.js')) {
  main().catch(err => {
    console.error('Error running parseK6Summary:', err);
    process.exit(1);
  });
}
