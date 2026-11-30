# StockSmart AI — Implementation History, Bug Fixes & Code Hardening

**Date:** November 30, 2026  
**Repository:** [https://github.com/navkumar1632006-debug/stock-smart-project-](https://github.com/navkumar1632006-debug/stock-smart-project-)  
**Active Release Branch:** `deploy-stocksmart-live`  
**Latest Verification Commit:** `1125dc7`  

---

## 1. Overview of Engineering Work Completed

This document details all technical investigations, root-cause analyses, code modifications, bug resolutions, and hardening measures implemented on StockSmart AI to transform the codebase into a production-ready, Dockerized, and verifiable release.

---

## 2. Detailed Technical Fixes & Code Changes

### Fix 1: Docker SPA Routing & Static Path Resolution
* **Commit:** `d032b4f` (`fix(server): resolve production static directory and isolate API 404s`)
* **Problem / Symptom:**
  In GitHub Actions CI Run `46469021973`, the Docker container built successfully and `/api/health` returned HTTP 200, but requesting the client route `GET /dashboard` failed with **HTTP 404 Not Found**.
* **Root Cause:**
  In `server.ts`, the static asset serving logic used `path.resolve(__dirname, 'dist')`. When the project was compiled for production with esbuild, the output was placed at `dist/server.cjs`. Inside the running container, `__dirname` evaluated to `/app/dist`. Consequently, `path.resolve(__dirname, 'dist')` attempted to find `/app/dist/dist`, which did not exist on the container filesystem. Furthermore, unhandled `/api/*` routes were falling through to the SPA wildcard handler, which incorrectly returned the HTML page for broken API endpoints.
* **Implementation:**
  1. Implemented a robust path resolver function `resolveDistPath()` in `server.ts` that sequentially checks candidate directories (`path.join(__dirname, '..', 'dist')`, `path.join(__dirname, 'dist')`, and `path.join(process.cwd(), 'dist')`) for the existence of `index.html` and `assets/`.
  2. Registered static middleware pointing to the validated path.
  3. Added an explicit 404 handler for all `/api/*` routes before the wildcard handler:
     ```typescript
     app.all('/api/*', (req, res) => {
       res.status(404).json({
         error: 'Not Found',
         message: `API endpoint ${req.method} ${req.originalUrl} does not exist.`
       });
     });
     ```
  4. Added the wildcard SPA catch-all route (`app.get('*', ...)`) to serve `index.html` with appropriate no-cache headers.
* **Verification Evidence:**
  Local tests and GitHub Actions verified that `GET /dashboard` returned HTTP 200 with the full HTML payload, and `GET /api/unknown` returned HTTP 404 JSON.

---

### Fix 2: Vitest CI Checkout Self-Provisioning Fixture
* **Commit:** `c440dbc` (`test(spa): self-provision test fixtures when running before build in CI`)
* **Problem / Symptom:**
  In GitHub Actions CI Run `46472184163`, `npm run test` failed during the automated verification step when running on a fresh GitHub runner checkout prior to `npm run build`.
* **Root Cause:**
  The test suite `src/lib/services/__tests__/phase20_spa_routing_resolution.test.ts` was designed to verify that the Express server correctly finds and serves `dist/index.html`. On a clean checkout where `npm run test` is executed before `npm run build`, the `dist/` directory had not yet been created, leading to a file not found assertion error.
* **Implementation:**
  Updated `phase20_spa_routing_resolution.test.ts` with a `beforeAll` lifecycle hook that inspects whether `dist/index.html` exists. If absent, the test dynamically creates a minimal test fixture directory with `index.html` and an asset directory, runs all assertions, and safely restores state in `afterAll`.
* **Verification Evidence:**
  `npm run test` runs cleanly on any fresh checkout regardless of whether `npm run build` has been run previously. All 7 tests in `phase20_spa_routing_resolution.test.ts` pass reliably.

---

### Fix 3: Docker Build-Time Argument Injection for Vite Bundling
* **Commit:** `16c626e` (`build(docker): declare build-time ARGs for Vite Supabase client bundling`)
* **Problem / Symptom:**
  Vite compiles frontend JavaScript statically at build time. In Docker multi-stage builds, environment variables defined in the hosting platform (such as Render) are passed during container execution, not during `docker build`, unless declared as `ARG`. Without this, the frontend bundle was compiled with empty strings for `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, causing client-side initialization failures in production.
* **Root Cause:**
  The builder stage in `Dockerfile` only copied `package*.json` and source code, running `npm run build` without exposing `ARG VITE_SUPABASE_URL` or `ARG VITE_SUPABASE_ANON_KEY`.
* **Implementation:**
  Modified Stage 1 (builder) of `Dockerfile` to explicitly declare build arguments immediately before the build command:
  ```dockerfile
  # Build-time environment arguments for Vite frontend bundling
  ARG VITE_SUPABASE_URL
  ARG VITE_SUPABASE_ANON_KEY
  ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
  ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

  RUN npm run build
  ```
  Strict security principle maintained: Only public publishable keys (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`) are declared as build arguments. Private service-role keys and AI provider keys are strictly excluded from Docker build arguments.
* **Verification Evidence:**
  GitHub Actions CI Run `46475605823` verified the build with build-args passed, successfully producing the frontend bundle with credentials properly bound.

---

### Fix 4: Trigger Guard Record Type Safety in Stored Procedures
* **Migration:** `supabase/migrations/20261119000000_fix_trigger_guard_record_types.sql`
* **Problem / Symptom:**
  During cascading database operations (such as deleting an inventory batch that triggers audit log insertions or stock adjustments), PostgreSQL reported `ERROR: record type mismatch in trigger function`.
* **Root Cause:**
  Trigger guard functions referenced `NEW` and `OLD` records across multiple tables using strict record types that failed when invoked from heterogeneous table triggers.
* **Implementation:**
  Refactored trigger functions to use `RECORD` polymorphic signatures with safe null checks and attribute access guards (`IF TG_OP = 'DELETE' THEN ... ELSE ... END IF`), ensuring transactional consistency across product, batch, and inventory movement cascades.
* **Verification Evidence:**
  Automated tests in `src/lib/services/__tests__/phase1_5_database_security.test.ts` verified that all 30 database transaction scenarios execute without trigger type mismatch errors.

---

### Fix 5: Atomic Stored Procedures for Business Mutations
* **Migrations:** `20260928000000_phase19_atomic_transactions.sql`, `20260929000000_phase20_procurement.sql`
* **Problem / Symptom:**
  Original prototype code performed multi-step database writes from the client side (e.g., deducting stock in one query, then creating a sale record in a second query). If the client disconnected or encountered an error mid-operation, the database was left in an inconsistent state (phantom sales or untracked stock deductions).
* **Implementation:**
  Replaced client-side multi-query sequences with atomic PostgreSQL stored procedures running inside transactions (`BEGIN ... COMMIT`) with `SECURITY DEFINER`:
  1. `process_sale(p_store_id, p_user_id, p_items, p_payment_method, p_gst_amount, p_discount_amount)`: Atomically validates stock availability, deducts inventory across batches, creates sale headers and line items, and logs stock movements.
  2. `process_stock_adjustment(p_product_id, p_action, p_quantity, p_reason, p_user_id)`: Atomically modifies `products.stock_level` and writes an audit log in `stock_movements`.
  3. `process_khata_transaction(p_customer_id, p_type, p_amount, p_notes, p_store_id)`: Atomically updates `khata_customers.current_balance` and records ledger entries.
  4. `receive_purchase_order(p_po_id, p_received_items)`: Validates order status, increments product stock levels, and creates new inventory batches.
  5. `process_loyalty_transaction(p_customer_phone, p_store_id, p_points, p_action)`: Atomically accrues or redeems customer loyalty points.
* **Verification Evidence:**
  Automated tests in `salesService.test.ts`, `procurementService.test.ts`, and `inventoryService.ts` confirm ACID compliance.

---

### Fix 6: Edge Function Payload Bounding & Rate Limiting
* **Source:** `supabase/functions/ai-assistant/index.ts`
* **Problem / Symptom:**
  Unbounded incoming JSON requests could cause out-of-memory crashes on Deno Edge Runtime instances, and abusive clients could exhaust HuggingFace API quotas.
* **Implementation:**
  1. Implemented a strict 32KB (`MAX_REQUEST_BYTES = 32768`) streaming reader limit. If the incoming payload stream exceeds 32KB, the stream is canceled immediately and HTTP 413 (Payload Too Large) is returned.
  2. Enforced Bearer JWT authentication on all incoming requests; anonymous calls are rejected with HTTP 401.
  3. Added database-backed rate limiting (`supabase/migrations/20261116020000_phase23_ai_rate_limiting.sql`) tracking per-user requests per hour.
* **Verification Evidence:**
  5 automated tests in `phase2_ai_security_fallback.test.ts` verify payload size rejection, authorization enforcement, and deterministic fallback when offline.

---

### Fix 7: Mobile App Configuration & Deep Linking Scheme
* **Files:** `mobile/app.json`, `mobile/src/lib/supabase.ts`
* **Problem / Symptom:**
  Mobile app was vulnerable to configuration divergence from the web platform and lacked deep-link handling for email verification links.
* **Implementation:**
  1. Aligned `mobile/src/lib/supabase.ts` to connect to the unified Supabase project `https://dsshzxopmfxzzihhiopi.supabase.co`.
  2. Configured custom URL scheme `stocksmart` and Android package `com.stocksmart.app` in `mobile/app.json`.
  3. Configured `expo-camera` permissions in `app.json` with descriptive disclosure strings for Google Play compliance.
* **Verification Evidence:**
  Mobile configuration verified; deep link paths `stocksmart://auth/callback` and `stocksmart://reset-password` handled in navigation stack.
