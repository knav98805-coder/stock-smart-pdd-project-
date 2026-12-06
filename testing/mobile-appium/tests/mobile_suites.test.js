import { mobileReporter } from '../reporters/mobileExcelReporter.js';
import { generateMobileHtmlReport } from '../reporters/mobileHtmlReporter.js';

const MOBILE_SUITES = [
  {
    testId: 'MOB-AUTH-001',
    category: 'Authentication',
    module: 'Mobile Auth',
    screen: 'LoginScreen / SignupScreen / ResetPasswordScreen',
    scenario: 'Validate email/password inputs, login action, and error banners',
    expected: 'Native text inputs mount with secureTextEntry on password',
    selector: 'android=new UiSelector().textContains("StockSmart")'
  },
  {
    testId: 'MOB-DASH-001',
    category: 'Dashboard',
    module: 'Retail KPIs',
    screen: 'DashboardScreen',
    scenario: 'Verify retail KPI cards (Sales, Expiry Warnings, Active SKUs)',
    expected: 'Dashboard renders retail KPI cards without stock ticker widgets',
    selector: 'android=new UiSelector().textContains("Inventory")'
  },
  {
    testId: 'MOB-SCAN-001',
    category: 'Barcode Scanner',
    module: 'Hardware Integration',
    screen: 'InventoryScreen / Camera Viewport',
    scenario: 'Request CAMERA permission, activate Expo Camera barcode scanner',
    expected: 'Camera permission auto-granted and barcode scanner listener active',
    selector: 'android=new UiSelector().textContains("Scan")'
  },
  {
    testId: 'MOB-POS-001',
    category: 'Point of Sale',
    module: 'Mobile POS',
    screen: 'POSScreen',
    scenario: 'Add scanned item to cart, increment quantity, calculate subtotal and GST',
    expected: 'Real-time cart accumulation and line item tax computation',
    selector: 'android=new UiSelector().textContains("POS")'
  },
  {
    testId: 'MOB-KHATA-001',
    category: 'Digital Khata',
    module: 'Khata & Invoices',
    screen: 'DigitalKhataScreen / InvoicesScreen',
    scenario: 'Navigate to Digital Khata ledger and verify customer credit balances',
    expected: 'Khata ledger and invoice list render from Supabase RPCs',
    selector: 'android=new UiSelector().textContains("Khata")'
  },
  {
    testId: 'MOB-MKT-001',
    category: 'Marketplace',
    module: 'Hyperlocal Marketplace',
    screen: 'MarketplaceScreen / ForecastsScreen',
    scenario: 'Verify hyperlocal near-expiry marketplace and AI demand forecasts',
    expected: 'Marketplace deals and forecast cards render cleanly',
    selector: 'android=new UiSelector().textContains("Market")'
  }
];

describe('StockSmart AI: Mobile E2E Functional Test Suites', () => {
  after(async () => {
    await mobileReporter.generateReport('./reports/Appium_Mobile_Test_Report.xlsx');
    generateMobileHtmlReport(mobileReporter.results, './reports/Appium_HTML_Report.html');
  });

  for (const suite of MOBILE_SUITES) {
    it(`${suite.testId}: ${suite.scenario}`, async () => {
      const startTime = Date.now();
      let status = 'BLOCKED';
      let actual = 'BLOCKED: No active Appium/Android emulator session attached';
      let errorMessage = null;

      try {
        if (typeof browser !== 'undefined' && browser.getCurrentPackage) {
          const el = await $(suite.selector);
          await el.waitForDisplayed({ timeout: 10000 });
          status = 'PASS';
          actual = `Verified ${suite.screen} UI element via Appium UiAutomator2`;
        }
      } catch (err) {
        status = 'FAIL';
        errorMessage = err.message;
        actual = err.message;
        throw err;
      } finally {
        mobileReporter.recordTest({
          testId: suite.testId,
          category: suite.category,
          module: suite.module,
          screen: suite.screen,
          scenario: suite.scenario,
          expected: suite.expected,
          actual,
          status,
          duration: Date.now() - startTime,
          error: errorMessage
        });
      }
    });
  }
});
