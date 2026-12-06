import { mobileReporter } from '../reporters/mobileExcelReporter.js';
import { generateMobileHtmlReport } from '../reporters/mobileHtmlReporter.js';

describe('StockSmart AI: Mobile Android Smoke Test', () => {
  it('MOB-SMOKE-001: Should launch StockSmart Android App on emulator and verify package', async () => {
    const startTime = Date.now();
    let status = 'BLOCKED';
    let actual = 'BLOCKED: No active Appium/Android emulator session attached';
    let errorMessage = null;

    try {
      if (typeof browser !== 'undefined' && browser.getCurrentPackage) {
        const rootApp = await $('android=new UiSelector().className("android.widget.FrameLayout")');
        await rootApp.waitForDisplayed({ timeout: 15000 });

        const currentPackage = await browser.getCurrentPackage();
        console.log(`Current App Package: ${currentPackage}`);
        expect(currentPackage).toBe('com.stocksmart.app');
        status = 'PASS';
        actual = 'Package identity verified as com.stocksmart.app';
      }
    } catch (err) {
      status = 'FAIL';
      errorMessage = err.message;
      actual = err.message;
      throw err;
    } finally {
      const duration = Date.now() - startTime;
      mobileReporter.recordTest({
        testId: 'MOB-SMOKE-001',
        category: 'Smoke',
        module: 'Startup',
        screen: 'SplashScreen / Root View',
        scenario: 'Cold launch StockSmart app and verify package identity',
        expected: 'App launches to foreground and package matches com.stocksmart.app',
        actual,
        status,
        duration,
        error: errorMessage
      });
      await mobileReporter.generateReport('./reports/Appium_Mobile_Test_Report.xlsx');
      generateMobileHtmlReport(mobileReporter.results, './reports/Appium_HTML_Report.html');
    }
  });
});
