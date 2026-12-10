# StockSmart AI — Automated Testing Infrastructure

## Architecture
StockSmart AI uses isolated Node.js testing projects under `testing/` so test dependencies never pollute production Web (`package.json`) or Mobile (`mobile/package.json`) bundles:

- `testing/web-e2e/` — Selenium WebDriver + Mocha + Chai + ExcelJS Web E2E suite (Page Object Model, headless Chrome, failure screenshots, Excel & HTML reports).
- `testing/mobile-appium/` — Independent Appium 2 + WebdriverIO + UiAutomator2 + Mocha + ExcelJS Android E2E suite (`com.stocksmart.app`).
- `testing/performance/` — Grafana k6 100-VU / 1-minute baseline load test + `parseK6Summary.js` Excel/HTML reporter.
- `testing/security/` — Secret scanner, SAST pattern scanner, `npm audit`, PostgreSQL RLS/trigger migration audit, and Express middleware audit.
- `testing/scripts/generate-excel-report.js` — Aggregates real Web (`web-results.json`), Mobile (`mobile-results.json`), and k6 (`summary.json`) outputs into the 8-sheet `testing/reports/excel/StockSmart_AI_E2E_Test_Analysis.xlsx` workbook.
- `testing/TEST_COVERAGE_MATRIX.md` — Maps all StockSmart AI features across Web, Mobile, API, and Security tests.

## Installation
```powershell
# Web Selenium E2E
cd testing/web-e2e ; npm ci

# Mobile Appium E2E
cd testing/mobile-appium ; npm ci

# Performance & Security Reporters
cd testing/performance ; npm ci
cd testing/security ; npm ci
```

## Environment Variables
- **Web E2E:** `BASE_URL` (default `http://localhost:3000`), `HEADLESS` (`true`/`false`), `CHROME_BIN`, `CHROMEDRIVER_BIN`.
- **Mobile Appium:** `APPIUM_PORT` (`4723`), `ANDROID_DEVICE_NAME`, `ANDROID_PLATFORM_VERSION`, `AVD_NAME`, `APP_PACKAGE` (`com.stocksmart.app`), `APP_ACTIVITY` (`com.stocksmart.app.MainActivity`), `APK_PATH` (defaults to `../../mobile/android/app/build/outputs/apk/debug/app-debug.apk`).
- **Load Test:** `BACKEND_URL` (default `http://127.0.0.1:3000`).

## Running Tests
```powershell
# 1. Build & start production Web server (port 3000)
npm run build
$env:NODE_ENV="production"; $env:PORT="3000"; node dist/server.cjs

# 2. Run Web Selenium E2E (18 tests)
cd testing/web-e2e ; $env:HEADLESS="true" ; npm test

# 3. Run Mobile Appium E2E (requires ADB device/emulator + APK)
adb devices -l
cd testing/mobile-appium ; npm test

# 4. Run Security Audit
node testing/security/scripts/securityAuditor.js

# 5. Generate Combined 8-Sheet Excel Analysis Workbook
node testing/scripts/generate-excel-report.js
```

## Reports & Artifacts
- Combined Excel Analysis: `testing/reports/excel/StockSmart_AI_E2E_Test_Analysis.xlsx`
- Combined Summary: `testing/reports/combined/Combined_E2E_Summary.md`
- Web Reports: `testing/web-e2e/reports/Selenium_Test_Report.xlsx`, `Selenium_HTML_Report.html`, `web-results.json`
- Mobile Reports: `testing/mobile-appium/reports/Appium_Mobile_Test_Report.xlsx`, `Appium_HTML_Report.html`, `mobile-results.json`
- Performance Reports: `testing/performance/reports/API_Load_Test_Report.xlsx`, `API_Load_Test_Report.html`
- Security Reports: `testing/security/reports/Web_Security_Report.xlsx`, `Backend_Security_Report.xlsx`, `Security_Audit_Report.html`, `security-findings.md`

## GitHub Actions Workflows
- `.github/workflows/web-e2e.yml` — Headless Chrome Selenium suite + combined Excel generation + artifact upload (`stocksmart-web-e2e-*`)
- `.github/workflows/android-e2e.yml` — Mobile TypeScript, `npm audit`, Appium syntax & report generation (`stocksmart-mobile-appium-*`)
- `.github/workflows/load-test.yml` — k6 100-VU / 1-minute baseline against production `dist/server.cjs` (`stocksmart-api-load-*`)
- `.github/workflows/security-review.yml` — Secret scan, SAST, `npm audit`, RLS/server audit (`stocksmart-security-audit-*`)

## Known Limitations
- Live Appium mobile execution requires an attached Android physical device (with USB debugging) or a running Android Emulator (`AVD_NAME`) and built APK (`app-debug.apk`). When no device/emulator is attached, mobile tests record `BLOCKED` / `NOT EXECUTED` rather than fabricating passes.
- `k6` load testing requires the `k6` CLI binary (installed automatically in GitHub Actions via `grafana/setup-k6-action@v1`).
