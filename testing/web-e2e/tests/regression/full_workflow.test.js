import { getDriver, quitDriver } from '../../utils/driverFactory.js';
import { LoginPage } from '../../pages/LoginPage.js';
import { DashboardPage } from '../../pages/DashboardPage.js';
import { excelReporter } from '../../reporters/excelReporter.js';
import { generateHtmlReport } from '../../reporters/htmlReporter.js';
import { takeScreenshot } from '../../utils/screenshotManager.js';
import { expect } from 'chai';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

describe('StockSmart Web E2E: Full Regression Workflow', function () {
  this.timeout(60000);
  let driver;
  let loginPage;
  let dashboardPage;

  before(async function () {
    driver = await getDriver();
    loginPage = new LoginPage(driver);
    dashboardPage = new DashboardPage(driver);
  });

  after(async function () {
    await excelReporter.generateReport();
    generateHtmlReport(excelReporter.results);
    await quitDriver();
  });

  afterEach(async function () {
    const test = this.currentTest;
    const duration = test.duration || 0;
    let screenshotName = null;

    if (test.state === 'failed') {
      screenshotName = await takeScreenshot(driver, test.title);
    }

    excelReporter.recordTestResult({
      testId: test.ctx?.testId || 'REG-001',
      category: 'Regression',
      module: 'End-to-End Journey',
      scenario: test.title,
      expected: 'System maintains routing, auth validation, API health, and storefront consistency',
      actual: test.state === 'passed' ? 'Verified multi-route SPA, auth validation, and backend API isolation' : (test.err?.message || 'Failed'),
      status: test.state === 'passed' ? 'PASS' : (test.state === 'pending' ? 'SKIPPED' : 'FAIL'),
      duration,
      error: test.err?.message || null,
      stack: test.err?.stack || null,
      screenshot: screenshotName
    });
  });

  it('REG-001: End-to-End Unauthenticated Journey, SPA Routes & Backend API Contract', async function () {
    this.testId = 'REG-001';

    // 1. Login gate + validation
    await loginPage.open();
    expect(await loginPage.isLoginFormVisible()).to.equal(true);
    await loginPage.login('', '');
    expect(await loginPage.getErrorMessage()).to.include('Email is required');

    // 2. Signup navigation
    await loginPage.navigateToSignup();
    expect(await loginPage.isSignupFormVisible()).to.equal(true);

    // 3. Public Hyperlocal Marketplace route
    await dashboardPage.navigateTo('/marketplace');
    await driver.sleep(600);
    const marketText = await driver.executeScript('return (document.body.innerText || "").toLowerCase()');
    expect(marketText).to.include('hyperlocal market');

    // 4. Password Reset route
    await dashboardPage.navigateTo('/reset-password');
    await driver.sleep(600);
    const resetText = await driver.executeScript('return (document.body.innerText || "").toLowerCase()');
    expect(resetText).to.include('reset password');

    // 5. Backend API health, readiness & 404 JSON isolation
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    expect(healthRes.status).to.equal(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).to.equal('ok');

    const notFoundRes = await fetch(`${BASE_URL}/api/nonexistent-regression-check`);
    expect(notFoundRes.status).to.equal(404);
    expect(notFoundRes.headers.get('content-type') || '').to.include('application/json');
  });
});
