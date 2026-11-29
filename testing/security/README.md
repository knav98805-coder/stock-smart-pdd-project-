# StockSmart AI — Security Audit and Compliance Suite

This directory contains the automated security auditing tools and report generators for the StockSmart AI platform.

---

## Security Domains Covered

1. **Secret Scanning:** Scans all source repositories and scripts for accidentally exposed private keys, database passwords, or third-party service tokens.
2. **Database Layer 1 Privilege Audit:** Validates that direct client `UPDATE`/`INSERT` permissions are revoked on financial columns (`products.stock_level`, `khata_customers.balance`, `loyalty_customers.points_balance`).
3. **Database Layer 2 Trigger Defense:** Validates table-specific `SECURITY INVOKER` trigger guards that block direct client tampering.
4. **Stored Procedure Isolation:** Validates `SECURITY DEFINER` procedures with search path enforcement.
5. **API Perimeter Defense:** Validates Helmet security headers, CORS origin verification, and rate limiting in `server.ts`.

---

## Directory Structure

```
testing/security/
├── package.json              # Isolated dependencies
├── scripts/
│   └── securityAuditor.js    # Comprehensive scanner & report generator
├── reports/                  # Generated security evidence
│   ├── Web_Security_Report.xlsx
│   ├── Backend_Security_Report.xlsx
│   └── Security_Executive_Summary.md
└── README.md
```

---

## Execution Commands

```bash
# Execute full security audit and generate Excel & Markdown evidence
npm run test:security
```

---

## Quality Gate Policy

- **Zero-Critical Policy:** All verified critical vulnerabilities block the CI quality gate.
- **Zero-High Policy:** All verified high vulnerabilities block the CI quality gate.
