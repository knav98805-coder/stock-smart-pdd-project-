# StockSmart AI — k6 Performance and Baseline Load Testing

This directory contains the independent k6 performance and load testing framework for the StockSmart AI backend API.

---

## Load Profile

- **Virtual Users (VUs):** 100 concurrent virtual users
- **Duration:** 1 minute (60 seconds)
- **Target Endpoints:** `/api/health` (safe, non-destructive read operations)
- **Quality Gate Thresholds:**
  - `http_req_failed`: `rate < 0.05` (below 5% error rate)
  - `http_req_duration`: `p(95) < 1500ms` (95% of requests complete under 1.5 seconds)

---

## Directory Structure

```
testing/performance/
├── package.json              # Isolated dependencies
├── load-test.js              # k6 test scenario script
├── parseK6Summary.js         # Excel & HTML report parser
├── reports/                  # Generated performance evidence
│   ├── API_Load_Test_Report.xlsx
│   ├── API_Load_Test_Report.html
│   └── summary.json
└── README.md
```

---

## Execution Commands

```bash
# Run 100 VU 1-minute load test and parse output to Excel and HTML
npm run test:load

# Parse existing summary.json to regenerate reports
npm run report
```

---

## Report Artifacts

1. **`reports/API_Load_Test_Report.xlsx`**:
   - Performance Summary
   - Request Statistics
   - Response Time Analysis
   - Throughput Analysis
   - HTTP Status Distribution
   - Threshold Evaluation
   - Test Environment

2. **`reports/API_Load_Test_Report.html`**:
   - Modern responsive performance dashboard with SLA threshold verification.
