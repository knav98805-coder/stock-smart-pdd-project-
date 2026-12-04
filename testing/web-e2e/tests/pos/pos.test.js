import { getDriver, quitDriver } from '../../utils/driverFactory.js';
import { POSPage } from '../../pages/POSPage.js';
import { excelReporter } from '../../reporters/excelReporter.js';
import { generateHtmlReport } from '../../reporters/htmlReporter.js';
import { expect } from 'chai';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

describe('StockSmart Web E2E: Point of Sale & Auth Entry Module', function () {
  this.timeout(60000);
  let driver;
  let posPage;

  before(async function () {
    driver = await getDriver();
    posPage = new POSPage(driver);
  });

  after(async function () {
    await excelReporter.generateReport();
    generateHtmlReport(excelReporter.results);
    await quitDriver();
  });

  it('POS-001: Should serve SPA shell on / and expose email/password + Google OAuth entrypoints', async function () {
    this.testId = 'POS-001';
    const start = Date.now();
    await posPage.navigateTo('/');
    await driver.sleep(1000);

    const authControls = await driver.executeScript(`
      const email = document.querySelector('input[type="email"]');
      const pwd = document.querySelector('input[type="password"]');
      const buttons = Array.from(document.querySelectorAll('button')).map(b => (b.innerText || '').trim().toLowerCase());
      const hasGoogle = buttons.some(t => t.includes('google'));
      return { hasEmail: Boolean(email), hasPwd: Boolean(pwd), hasGoogle };
    `);

    expect(authControls.hasEmail).to.equal(true);
    expect(authControls.hasPwd).to.equal(true);
    expect(authControls.hasGoogle).to.equal(true);

    excelReporter.recordTestResult({
      testId: 'POS-001',
      category: 'Point of Sale',
      module: 'Auth Entry',
      scenario: 'Verify primary storefront login gate renders email, password, and Google OAuth button',
      expected: 'All authentication inputs and Google OAuth trigger present in DOM',
      actual: JSON.stringify(authControls),
      status: 'PASS',
      duration: Date.now() - start
    });
  });

  it('POS-002: Should return structured JSON 404 (not SPA HTML) for unknown /api/* requests', async function () {
    this.testId = 'POS-002';
    const start = Date.now();
    const res = await fetch(`${BASE_URL}/api/nonexistent-pos-check`);
    const contentType = res.headers.get('content-type') || '';
    const body = await res.json();

    expect(res.status).to.equal(404);
    expect(contentType).to.include('application/json');
    expect(body.error).to.equal('API endpoint not found');

    excelReporter.recordTestResult({
      testId: 'POS-002',
      category: 'Point of Sale',
      module: 'API Isolation',
      scenario: 'Verify unknown /api/* paths return HTTP 404 JSON rather than falling back to index.html',
      expected: 'HTTP 404 JSON error payload',
      actual: `HTTP ${res.status} (${contentType}): ${body.error}`,
      status: 'PASS',
      duration: Date.now() - start
    });
  });
});
