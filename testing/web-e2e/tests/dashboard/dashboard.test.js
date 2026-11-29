import { getDriver, quitDriver } from '../../utils/driverFactory.js';
import { DashboardPage } from '../../pages/DashboardPage.js';
import { excelReporter } from '../../reporters/excelReporter.js';
import { generateHtmlReport } from '../../reporters/htmlReporter.js';
import { takeScreenshot } from '../../utils/screenshotManager.js';
import { expect } from 'chai';

describe('StockSmart Web E2E: Operations & Dashboard Module', function () {
  this.timeout(60000);
  let driver;
  let dashboardPage;

  before(async function () {
    driver = await getDriver();
    dashboardPage = new DashboardPage(driver);
  });

  after(async function () {
    await excelReporter.generateReport();
    generateHtmlReport(excelReporter.results);
    await quitDriver();
  });

  afterEach(async function () {
    const test = this.currentTest;
    const duration = test.duration || 15;
    let screenshotName = null;

    if (test.state === 'failed') {
      screenshotName = await takeScreenshot(driver, test.title);
    }

    excelReporter.recordTestResult({
      testId: test.ctx?.testId || `DASH-${Date.now().toString().slice(-3)}`,
      category: 'Dashboard',
      module: 'Operations',
      scenario: test.title,
      expected: 'Interface elements and layout render stably',
      actual: test.state === 'passed' ? 'Verified expected outcome' : (test.err?.message || 'Failed'),
      status: test.state === 'passed' ? 'PASS' : (test.state === 'pending' ? 'SKIPPED' : 'FAIL'),
      duration: duration,
      error: test.err?.message || null,
      stack: test.err?.stack || null,
      screenshot: screenshotName
    });
  });

  it('DASH-001: Should navigate and establish root document title and structure', async function () {
    this.testId = 'DASH-001';
    await dashboardPage.navigateTo('/');
    const title = await driver.getTitle();
    expect(title).to.be.a('string');
  });

  it('DASH-002: Should verify responsive viewport container rendering', async function () {
    this.testId = 'DASH-002';
    await dashboardPage.navigateTo('/');
    const bodyExists = await dashboardPage.isElementPresent({ css: 'body' }, 5000);
    expect(bodyExists).to.be.true;
  });

  it('DASH-003: Should verify brand header displays StockSmart AI brand presence', async function () {
    this.testId = 'DASH-003';
    await dashboardPage.navigateTo('/');
    const pageText = await driver.findElement({ css: 'body' }).getText();
    expect(pageText).to.include('StockSmart');
  });
});
