# StockSmart AI — Web Selenium E2E Automation Testing

This directory contains the independent Selenium WebDriver end-to-end automation test suite for the StockSmart AI Web Application.

---

## Architecture

- **Engine:** Selenium WebDriver (v4.29) + Chrome / ChromeDriver
- **Runner:** Mocha (v11) with BDD syntax
- **Assertions:** Chai (v5)
- **Reporting:** ExcelJS (multi-sheet workbook) + Responsive HTML Dashboard
- **Pattern:** Page Object Model (POM) with explicit synchronizations

---

## Directory Structure

```
testing/web-e2e/
├── package.json              # Isolated dependencies
├── selenium.config.js        # Environment & timeout configuration
├── pages/                    # Page Object Model classes
├── fixtures/                 # Test data fixtures
├── reporters/                # Excel & HTML report generators
├── reports/                  # Generated test evidence
│   ├── Selenium_Test_Report.xlsx
│   ├── Selenium_HTML_Report.html
│   └── screenshots/
├── tests/                    # Modular test suites
│   ├── authentication/
│   ├── dashboard/
│   ├── inventory/
│   ├── pos/
│   ├── analytics/
│   └── regression/
└── utils/                    # Driver factory and screenshot manager
```

---

## Execution Commands

```bash
# Install dependencies
npm ci

# Run all tests in headless mode
npm run test:headless

# Run specific module
npm run test:auth
npm run test:dashboard
npm run test:inventory
npm run test:pos

# Generate reports from previous runs
npm run report
```

---

## Report Artifacts

1. **`reports/Selenium_Test_Report.xlsx`**:
   - Executive Summary
   - Test Case Details
   - Module-wise Analysis
   - Pass/Fail Distribution
   - Execution Time Analysis
   - Defect Analysis
   - Failed Test Details
   - Browser and Environment Details

2. **`reports/Selenium_HTML_Report.html`**:
   - Dark-mode responsive test execution dashboard with metrics and status breakdown.
