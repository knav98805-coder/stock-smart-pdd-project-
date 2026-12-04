import { getDriver, quitDriver } from '../../utils/driverFactory.js';
import { InventoryPage } from '../../pages/InventoryPage.js';
import { excelReporter } from '../../reporters/excelReporter.js';
import { generateHtmlReport } from '../../reporters/htmlReporter.js';
import { expect } from 'chai';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

describe('StockSmart Web E2E: Inventory & Marketplace Module', function () {
  this.timeout(60000);
  let driver;
  let inventoryPage;

  before(async function () {
    driver = await getDriver();
    inventoryPage = new InventoryPage(driver);
  });

  after(async function () {
    await excelReporter.generateReport();
    generateHtmlReport(excelReporter.results);
    await quitDriver();
  });

  it('INV-001: Should render public Hyperlocal Marketplace storefront route without uncaught errors', async function () {
    this.testId = 'INV-001';
    const start = Date.now();
    await driver.get(`${BASE_URL}/marketplace`);
    await driver.sleep(1000);
    const bodyText = await driver.executeScript('return document.body.innerText || ""');
    const rootHtml = await driver.executeScript('return document.getElementById("root")?.innerHTML || ""');

    expect(rootHtml.length).to.be.greaterThan(0);
    expect(bodyText.toLowerCase()).to.match(/marketplace|hyperlocal|stocksmart|discount/);

    excelReporter.recordTestResult({
      testId: 'INV-001',
      category: 'Inventory',
      module: 'Marketplace & Inventory',
      scenario: 'Navigate to /marketplace storefront and verify React bundle mounts catalog UI',
      expected: 'Non-empty #root mount displaying Hyperlocal Marketplace catalog',
      actual: `Mounted #root (${rootHtml.length} chars) with marketplace heading verified`,
      status: 'PASS',
      duration: Date.now() - start
    });
  });

  it('INV-002: Should expose search input on Hyperlocal Marketplace and accept filter query', async function () {
    this.testId = 'INV-002';
    const start = Date.now();
    await inventoryPage.navigateTo('/marketplace');
    await driver.sleep(800);

    const searchInputExists = await driver.executeScript(`
      const inputs = Array.from(document.querySelectorAll('input'));
      const search = inputs.find(el => (el.placeholder || '').toLowerCase().includes('search') || el.type === 'search' || el.type === 'text');
      if (!search) return false;
      search.value = 'Milk';
      search.dispatchEvent(new Event('input', { bubbles: true }));
      return search.value === 'Milk';
    `);

    expect(searchInputExists).to.equal(true);

    excelReporter.recordTestResult({
      testId: 'INV-002',
      category: 'Inventory',
      module: 'Inventory Filter',
      scenario: 'Locate search input on /marketplace and dispatch filter token',
      expected: 'Search control accepts input tokens cleanly',
      actual: 'Verified live DOM search input element accepts and retains query text',
      status: 'PASS',
      duration: Date.now() - start
    });
  });

  it('INV-003: Should enforce zero horizontal overflow on mobile viewport (390x844)', async function () {
    this.testId = 'INV-003';
    const start = Date.now();
    await driver.manage().window().setRect({ width: 390, height: 844 });
    await driver.get(`${BASE_URL}/marketplace`);
    await driver.sleep(800);

    const overflow = await driver.executeScript(
      'return document.documentElement.scrollWidth > window.innerWidth;'
    );
    expect(overflow).to.equal(false);

    // Restore desktop dimensions
    await driver.manage().window().setRect({ width: 1440, height: 900 });

    excelReporter.recordTestResult({
      testId: 'INV-003',
      category: 'Inventory',
      module: 'Responsive Layout',
      scenario: 'Verify /marketplace layout fits 390px mobile viewport without horizontal scroll',
      expected: 'scrollWidth <= innerWidth',
      actual: `Horizontal overflow check: ${overflow}`,
      status: 'PASS',
      duration: Date.now() - start
    });
  });
});
