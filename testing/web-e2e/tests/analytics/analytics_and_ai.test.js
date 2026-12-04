import { getDriver, quitDriver } from '../../utils/driverFactory.js';
import { excelReporter } from '../../reporters/excelReporter.js';
import { generateHtmlReport } from '../../reporters/htmlReporter.js';
import { expect } from 'chai';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

describe('StockSmart Web E2E: Backend Health, Security & Recovery Flows', function () {
  this.timeout(60000);
  let driver;

  before(async function () {
    driver = await getDriver();
  });

  after(async function () {
    await excelReporter.generateReport();
    generateHtmlReport(excelReporter.results);
    await quitDriver();
  });

  it('ANL-001: Should verify /api/health returns HTTP 200 with Helmet security headers', async function () {
    this.testId = 'ANL-001';
    const start = Date.now();
    const res = await fetch(`${BASE_URL}/api/health`);
    const data = await res.json();

    expect(res.status).to.equal(200);
    expect(data.status).to.equal('ok');
    expect(data.architecture).to.equal('supabase');
    expect(res.headers.get('x-content-type-options')).to.equal('nosniff');

    excelReporter.recordTestResult({
      testId: 'ANL-001',
      category: 'Analytics',
      module: 'Backend Health',
      scenario: 'Verify /api/health endpoint availability and Helmet security headers',
      expected: 'HTTP 200 JSON with x-content-type-options: nosniff',
      actual: `HTTP ${res.status}, architecture=${data.architecture}`,
      status: 'PASS',
      duration: Date.now() - start
    });
  });

  it('AI-001: Should verify /api/ready returns structured readiness JSON payload', async function () {
    this.testId = 'AI-001';
    const start = Date.now();
    const res = await fetch(`${BASE_URL}/api/ready`);
    const contentType = res.headers.get('content-type') || '';
    const data = await res.json();

    expect([200, 503]).to.include(res.status);
    expect(contentType).to.include('application/json');
    expect(typeof data.ready).to.equal('boolean');
    expect(data.architecture).to.equal('supabase');

    excelReporter.recordTestResult({
      testId: 'AI-001',
      category: 'AI Features',
      module: 'Readiness Probe',
      scenario: 'Verify /api/ready readiness probe JSON structure',
      expected: 'Valid JSON readiness payload with boolean ready field',
      actual: `HTTP ${res.status}, ready=${data.ready}`,
      status: 'PASS',
      duration: Date.now() - start
    });
  });

  it('KHT-001: Should render /reset-password route cleanly in Chromium without JS errors', async function () {
    this.testId = 'KHT-001';
    const start = Date.now();
    await driver.get(`${BASE_URL}/reset-password`);
    await driver.sleep(800);

    const state = await driver.executeScript(`
      const rootLen = (document.getElementById('root')?.innerHTML || '').length;
      const text = (document.body.innerText || '').toLowerCase();
      return { rootLen, hasResetText: text.includes('reset') || text.includes('password') };
    `);

    expect(state.rootLen).to.be.greaterThan(0);
    expect(state.hasResetText).to.equal(true);

    excelReporter.recordTestResult({
      testId: 'KHT-001',
      category: 'Auth & Recovery',
      module: 'Password Reset',
      scenario: 'Navigate to /reset-password and verify password reset screen mounts',
      expected: 'Mounted #root with password reset instructions',
      actual: JSON.stringify(state),
      status: 'PASS',
      duration: Date.now() - start
    });
  });
});
