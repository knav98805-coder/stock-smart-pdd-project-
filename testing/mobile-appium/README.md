# StockSmart AI — Appium Mobile E2E Automation Testing

This directory contains the independent Appium 2.x + WebdriverIO mobile automation test suite for the StockSmart AI Android Application (`com.stocksmart.app`).

---

## Architecture

- **Driver:** Appium 2.x with UiAutomator2 driver (`appium-uiautomator2-driver`)
- **Client Runner:** WebdriverIO (v9.2) + Mocha
- **Target App:** `com.stocksmart.app` (`com.stocksmart.app.MainActivity`)
- **Reporting:** ExcelJS (multi-sheet workbook) + Responsive HTML Dashboard
- **Artifacts:** `reports/Appium_Mobile_Test_Report.xlsx`, `reports/Appium_HTML_Report.html`

---

## Directory Structure

```
testing/mobile-appium/
├── package.json              # Isolated dependencies
├── config/
│   └── wdio.conf.js          # Appium & emulator capabilities
├── tests/                    # Mobile test suites
│   ├── smoke.test.js
│   └── mobile_suites.test.js
├── reporters/                # Excel & HTML report generators
├── reports/                  # Generated test evidence
│   ├── Appium_Mobile_Test_Report.xlsx
│   ├── Appium_HTML_Report.html
│   └── screenshots/
└── README.md
```

---

## Execution Commands

```bash
# Install dependencies
npm ci

# Start local Appium server (if running standalone)
npx appium

# Execute all mobile tests
npm test

# Execute smoke test only
npm run test:smoke

# Generate reports from previous runs
npm run report
```

---

## Report Artifacts

1. **`reports/Appium_Mobile_Test_Report.xlsx`**:
   - Executive Summary
   - Test Case Details
   - Module-wise Analysis
   - Device Information
   - Execution Time Analysis
   - Failed Test Details
   - Crash and Error Analysis
   - Pass/Fail Distribution

2. **`reports/Appium_HTML_Report.html`**:
   - Responsive mobile test execution dashboard with device information and pass distribution.
