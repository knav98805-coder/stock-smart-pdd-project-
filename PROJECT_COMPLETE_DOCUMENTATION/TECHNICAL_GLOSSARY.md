# StockSmart AI — Technical Glossary

| Term | Simple Definition | Technical Definition | StockSmart AI Example |
|---|---|---|---|
| **API** | A messenger that lets two programs talk. | Application Programming Interface defining endpoints, inputs, and outputs. | `/api/health`, `/api/ready`, and Supabase RPCs (`process_sale`). |
| **REST** | A standard web way to request and send data using URLs. | Representational State Transfer over HTTP (`GET`, `POST`, `PATCH`, `DELETE`). | Supabase PostgREST endpoints for `products` and `sales`. |
| **JSON** | A readable text format for storing and sending data. | JavaScript Object Notation key–value data interchange format. | `/api/ready` returns `{"ready":true,"databaseConfigured":true}`. |
| **JWT** | A digital ID card proving who is logged in. | JSON Web Token signed by auth server containing user claims (`sub` = `auth.uid()`). | Sent in `Authorization: Bearer <jwt>` to `ai-assistant`. |
| **CRUD** | The four basic data actions: Create, Read, Update, Delete. | Persistent storage operations mapped to SQL `INSERT`, `SELECT`, `UPDATE`, `DELETE`. | `ProductForm.tsx` & `ProductTable.tsx` managing `products`. |
| **PostgreSQL** | A powerful relational database storing tables safely. | ACID-compliant open-source object-relational database management system. | Hosts all 18 StockSmart AI tables on Supabase. |
| **RLS** | Database rules that hide other stores' rows from you. | Row Level Security policies evaluated per row in PostgreSQL using `auth.uid()`. | `store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())`. |
| **RPC** | Calling a database function directly by name. | Remote Procedure Call executing stored PL/pgSQL logic atomically on the server. | `supabase.rpc('process_sale', ...)` in `salesService.ts`. |
| **SECURITY DEFINER** | A database function that runs with elevated owner rights safely. | PostgreSQL function attribute executing with definer privileges and pinned `search_path`. | `has_store_role()`, `process_sale()`, `process_khata_transaction()`. |
| **FEFO** | Selling items closest to expiry before newer stock. | First-Expired, First-Out inventory allocation strategy. | `process_sale` deducts earliest-expiring `batches` first. |
| **Idempotency** | Repeating the same request has the same effect as doing it once. | Property ensuring duplicate retries do not cause duplicate mutations. | `idempotency_key UNIQUE` on `sales` and `stock_adjustments`. |
| **Edge Function** | Small cloud code running close to users on demand. | Serverless Deno TypeScript function hosted on Supabase Edge Runtime. | `supabase/functions/ai-assistant/index.ts`. |
| **Helmet** | A security shield adding safe HTTP headers. | Express middleware setting `X-Content-Type-Options`, `X-Frame-Options`, etc. | Configured in `server.ts`. |
| **CI/CD** | Automated testing and deployment on every code push. | Continuous Integration / Continuous Delivery pipelines. | 8 workflows in `.github/workflows/*.yml`. |
| **Vite** | Fast tool that bundles React code for browsers. | ESM-based dev server and Rollup production bundler. | `vite.config.ts` building `dist/`. |
| **SPA** | A website that updates pages smoothly without full reloads. | Single-Page Application serving `index.html` for client routes. | `server.ts` serves `dist/index.html` for `/dashboard` & `/marketplace`. |
| **Deterministic Heuristic** | Math rules that always give the same answer for the same input. | Closed-form rule/formula computation without trained ML model weights. | `calculateDynamicEnsembleForecast()` in `src/lib/forecaster.ts`. |
| **Digital Khata** | A digital credit ("udhaar") notebook for shop customers. | Ledger tracking customer credit (`credit`) and repayments (`debit`). | `khata_customers` & `khata_transactions` via `khataService.ts`. |
| **Docker Multi-Stage** | Building the app in one container and copying only the result to a tiny final container. | Two-`FROM` Dockerfile separating build tools from runtime image. | `Dockerfile` (`builder` + `runner` Node 24 Alpine). |
| **Selenium / Appium** | Robots that click through real browsers and Android apps to test them. | W3C WebDriver automation frameworks for Web (Chrome) and Mobile (UiAutomator2). | `testing/web-e2e/` and `testing/mobile-appium/`. |
