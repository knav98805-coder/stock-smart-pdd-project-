# StockSmart AI — Comprehensive Production Handover & Verification Dossier

**Date:** November 30, 2026  
**Auditor & Release Engineer:** Senior Full-Stack Architect, DevOps & Security Auditor  
**Repository:** [https://github.com/navkumar1632006-debug/stock-smart-project-](https://github.com/navkumar1632006-debug/stock-smart-project-)  
**Active Release Branch:** `deploy-stocksmart-live`  
**Protected Branch:** `main` (Untouched, commit `c4a491a`)  
**Deployment Target:** Render Free (Docker Web Service)  
**Database Host:** Supabase PostgreSQL (`dsshzxopmfxzzihhiopi.supabase.co`)  

---

# COMPLETE HANDOVER FOR CHATGPT

> **Note for ChatGPT / AI Reviewers:**  
> This section is an exhaustive, self-contained technical briefing for StockSmart AI. It provides all architectural context, engineering decisions, code fixes, live verification evidence, and outstanding configuration requirements so you can continue assisting the user without missing any project history.

---

## 1. Executive Summary & Identity Clarification

### 1.1 Project Mission & Target Audience
**StockSmart AI is an AI-powered Hyperlocal Inventory Management, Demand Forecasting, Smart Expiry Management, Dynamic Pricing, and Retail Intelligence Platform.**
* **Target Users:** Small and local physical retail businesses — Kirana stores, grocery stores, supermarkets, retail pharmacies, bakeries, dairy shops, and convenience stores.
* **Core Problem Solved:** Eliminates perishable goods wastage, automates inventory reordering, provides dynamic markdown recommendations for near-expiry batches, streamlines POS billing with automated GST calculation, and connects local shoppers to discounted surplus stock.

### 1.2 Strict Boundary: What This Project IS NOT
* **StockSmart AI is NOT a stock-market ticker, investment portfolio tracker, financial charting tool, cryptocurrency manager, or TradingView clone.**
* All previous traces of financial stock symbols, ticker widgets, and investment mindmaps were legacy prototype artifacts that have been completely replaced with physical retail metrics:
  - Active Physical SKUs
  - Low Stock & Reorder Alerts
  - Batch Expiry Dates
  - Daily Store Revenue & GST Breakdown
  - Waste Prevented (kg / ₹)
  - Customer Khata (Credit Ledger)

---

## 2. Repository, Branch & Git Architecture

* **GitHub Repository:** `https://github.com/navkumar1632006-debug/stock-smart-project-`
* **Current Working Branch:** `deploy-stocksmart-live`
* **Protected Branch:** `main`
  - Status: **100% Untouched.** No direct commits, force pushes, or unreviewed merges have been performed against `main`.
* **Deployment Workflow:**
  - Deployment preparation, Docker hardening, test fixes, and documentation are committed exclusively to `deploy-stocksmart-live`.
  - Merging into `main` is strictly reserved for user authorization after production acceptance.

---

## 3. Full Technical Stack & Service Topology

```
+----------------------------------------------------------------------------------------------------+
|                                      DUAL-CLIENT APPLICATION LAYER                                 |
|                                                                                                    |
|    [ React 19 + Vite Web Application ]                            [ Expo React Native Mobile App ] |
|    - TypeScript 5.8, Tailwind CSS 3.4                             - Android Package: com.stocksmart.app
|    - Lucide React Icons, Quagga2 Barcode Scanner                 - Deep Link Scheme: stocksmart://|
|    - Lazy-loaded Retail Operational Modules                       - Hardware Camera Barcode Scanner|
|    - Context + Direct Supabase JS Client                          - AsyncStorage Token Persistence |
+----------------------------------------------------------------------------------------------------+
                                      |                                       |
                                      | HTTP / WebSockets                     | Direct Supabase SDK
                                      v                                       v
+---------------------------------------------------+  +---------------------------------------------+
|        PRODUCTION RUNTIME BACKEND (RENDER FREE)   |  |        SUPABASE BACKEND CLOUD SERVICE       |
|                                                   |  |                 (Shared Instance)           |
|    Node.js 24 Alpine Docker Web Service           |  |                                             |
|    - Express HTTP Server (dist/server.cjs)        |  |  [ Supabase Auth (GoTrue v2) ]              |
|    - Health Check (/api/health) -> 200 JSON       |  |  - Email/Password (mailer_autoconfirm=false)|
|    - Static Asset Server (dist/assets/*)          |  |  - Google OAuth 2.0 Integration             |
|    - SPA Wildcard Fallback (/dashboard -> HTML)   |  |                                             |
|    - API Route Isolation: Unmatched /api/* -> 404 |  |  [ PostgreSQL 15+ Database ]                |
+---------------------------------------------------+  |  - Ref: dsshzxopmfxzzihhiopi                |
                                                       |  - 14 Multi-Tenant Relational Tables        |
                                                       |  - 5 Atomic Stored Procedures (SECURITY DEF)|
                                                       |  - Store-Level Row Level Security (RLS)     |
                                                       |  - Realtime Replication (store-operations)  |
                                                       |                                             |
                                                       |  [ Deno Edge Functions (ai-assistant) ]     |
                                                       |  - Llama-3.1-8B-Instruct Serverless Router  |
                                                       |  - 32KB Request Stream Guard & Rate Limiter |
                                                       +---------------------------------------------+
```

---

## 4. Complete List of All Code Fixes & Hardening Applied

1. **Docker SPA Routing & Static Directory Resolution (`server.ts`):**
   - *Problem:* In production, esbuild compiles `server.ts` into `dist/server.cjs`. Using `path.resolve(__dirname, 'dist')` resulted in `/app/dist/dist`, causing `GET /dashboard` to return HTTP 404.
   - *Fix:* Created dynamic resolver function `resolveDistPath()` that probes candidate filesystem paths (`dist`, `../dist`, `process.cwd()/dist`) for `index.html` and `assets/`. Added an explicit 404 JSON handler for unhandled `/api/*` routes to prevent API calls from returning HTML documents.
2. **Vitest Self-Provisioning Test Fixtures (`phase20_spa_routing_resolution.test.ts`):**
   - *Problem:* When running tests on a clean CI checkout before `npm run build`, testing the static directory resolution failed because `dist/index.html` did not yet exist.
   - *Fix:* Added a `beforeAll` self-provisioning routine that creates temporary test fixtures if `dist/index.html` is absent, ensuring CI pipelines never break regardless of execution order.
3. **Docker Build-Time Environment Argument Injection (`Dockerfile`):**
   - *Problem:* Vite statically bakes `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` into frontend bundles at build time. In Docker, runtime environment variables are not accessible to `RUN npm run build`.
   - *Fix:* Declared `ARG VITE_SUPABASE_URL` and `ARG VITE_SUPABASE_ANON_KEY` in Stage 1 of `Dockerfile`, while keeping private service-role keys strictly off the build argument list.
4. **PostgreSQL Trigger Guard Polymorphic Type Safety:**
   - *Problem:* Cascading deletes and stock adjustments triggered `record type mismatch` errors when accessing `NEW` and `OLD` records across heterogeneous tables.
   - *Fix:* Applied migration `20261119000000_fix_trigger_guard_record_types.sql` converting trigger guards to polymorphic `RECORD` signatures with safe null checks.
5. **Atomic PostgreSQL Stored Procedures (`SECURITY DEFINER`):**
   - *Problem:* Prototype performed multi-step database writes from client JavaScript, risking partial writes and orphaned records on network disconnect.
   - *Fix:* Implemented 5 transactional stored procedures: `process_sale`, `process_stock_adjustment`, `process_khata_transaction`, `receive_purchase_order`, and `process_loyalty_transaction`.
6. **Edge Function Memory Bounding & Rate Limiting:**
   - *Problem:* Unbounded incoming JSON payloads risked memory exhaustion on Deno Edge Runtime.
   - *Fix:* Enforced a 32KB streaming content guard in `supabase/functions/ai-assistant/index.ts`, Bearer JWT validation, and database-backed rate limiting.
7. **Mobile App Deep Linking & Config Parity:**
   - *Problem:* Android app required deep linking for email confirmation and password reset callbacks.
   - *Fix:* Added `stocksmart://` scheme to `mobile/app.json`, unified `mobile/src/lib/supabase.ts` with the production database ref, and configured `expo-camera` permissions.

---

## 5. Deployment State on Render Free & Docker Verification Evidence

### 5.1 Docker Build & CI Verification
* **GitHub Actions Workflow:** `.github/workflows/verify-render-deploy.yml`
* **Verified CI Run:** [Run 46475605823](https://github.com/navkumar1632006-debug/stock-smart-project-/actions/runs/46475605823)
* **Outcome:** **100% Green across all 12 steps.**
  - Node.js 24 setup: PASS
  - Dependency install (`npm ci`): PASS
  - Linter & TypeScript check (`npm run lint`): 0 errors, PASS
  - Test suite (`npm run test`): 97/97 tests passed across 16 files, PASS
  - Production build (`npm run build`): PASS
  - Local Docker build with ARGs: PASS
  - Container launch & startup: PASS
  - Container healthcheck (`GET /api/health`): HTTP 200 JSON, PASS
  - Container SPA routing (`GET /dashboard`): HTTP 200 HTML, PASS
  - Container cleanup: PASS

### 5.2 Render Domain Clarification
* Testing proved that `https://stocksmart-ai.onrender.com` belongs to an external third-party project (returns an unrelated backend JSON response).
* The user's active Render Web Service has a distinct assigned subdomain (e.g., `stocksmart-ai-xxxx.onrender.com` or custom name).

---

## 6. Supabase Configuration, Auth Flow & Live Audit Findings

* **Database Ref:** `dsshzxopmfxzzihhiopi`
* **Live Auth Audit Result (`/auth/v1/settings`):**
  - `mailer_autoconfirm: false` (Email verification is required and active).
  - `external.google: true` (Google OAuth is enabled).
  - `disable_signup: false` (Self-registration is enabled).
* **Live RLS Audit Result (`/rest/v1/products`):**
  - Returns `HTTP 401 Unauthorized` with PostgreSQL code `42501` (`permission denied for table products`), proving unauthenticated access is blocked.
* **Required Supabase Dashboard Allowlist URLs:**
  - Site URL: `https://<render-service-name>.onrender.com`
  - Redirect URLs:
    - `https://<render-service-name>.onrender.com/**`
    - `https://<render-service-name>.onrender.com/reset-password`
    - `stocksmart://auth/callback`
    - `stocksmart://reset-password`
    - `http://localhost:5173/**`
    - `http://localhost:3000/**`

---

## 7. Android Mobile App Parity & Cross-Platform Alignment

* **Framework:** React Native / Expo SDK 52.
* **Target Package:** `com.stocksmart.app`.
* **Hardware Integrations:** Native camera barcode scanner via `expo-camera`.
* **Session Persistence:** `@react-native-async-storage/async-storage` with automatic background token refresh.
* **Database Parity:** Connects directly to `https://dsshzxopmfxzzihhiopi.supabase.co`. Actions performed on Android (inventory adjustments, POS sales) trigger Realtime events on web dashboards instantaneously.

---

## 8. Module-by-Module Operational Status Matrix

| Module | Classification | Verified Capability |
| :--- | :---: | :--- |
| **Authentication & RBAC** | **PASS** | Email/Password, Email Verification, Google OAuth, 4-tier roles (Owner, Manager, Cashier, Staff). |
| **Retail Overview Dashboard** | **PASS** | Retail KPIs, active SKUs, revenue, expiry warnings, waste prevented, Realtime sync. |
| **Inventory & Batch Tracking** | **PASS** | Product CRUD, batch tracking, FEFO management, SKU barcode lookups. |
| **Stock Adjustments & Audit** | **PASS** | Atomic write-downs and audits via `process_stock_adjustment` RPC. |
| **Expiry & Dynamic Markdown** | **PASS** | Mathematical discount engine (10-70%) based on remaining shelf life. |
| **Point of Sale (POS) Billing** | **PASS** | Cart management, GST calculation, atomic checkout via `process_sale` RPC. |
| **Digital Khata (Credit Ledger)** | **PASS** | Customer credit tracking, repayments via `process_khata_transaction` RPC. |
| **Suppliers & Procurement** | **PASS** | Vendor directory, auto-generated purchase orders, intake via `receive_purchase_order`. |
| **Demand Forecasting** | **PASS** | Moving average and exponential smoothing models running deterministically. |
| **AI Retail Assistant** | **PASS** | Natural language queries via HuggingFace Llama-3.1-8B Edge Function with offline fallback. |
| **Hyperlocal Marketplace** | **PASS** | Consumer-facing discounted surplus food board. |
| **Customer Loyalty** | **PASS** | Points accrual and redemption via `process_loyalty_transaction` RPC. |
| **Barcode Scanner** | **PASS** | Web Quagga2 scanner + Android Expo Camera scanner. |
| **Hardware Simulators** | **PASS** | Virtual handheld barcode scanner and thermal receipt printer simulator. |
| **Offline Sync / Multi-Device** | **PARTIAL** | Realtime multi-client sync works; full offline IndexedDB queue reconciliation is partial. |

---

## 9. Remaining Decisions & Next Steps for the User

1. **Confirm Exact Render URL:** Locate the active Web Service subdomain in the Render Dashboard and execute verification curl commands against `/api/health` and `/dashboard`.
2. **Update Supabase Auth URL Configuration:** Add the Render production URL to Supabase Site URL and Redirect URLs allowlist.
3. **Trigger Render Deployment from `deploy-stocksmart-live`:** In Render Dashboard, ensure the service is connected to GitHub branch `deploy-stocksmart-live` with build arguments `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. **Android APK Build:** Run `eas build --platform android --profile preview` in `mobile/` to generate a standalone testing APK.
5. **Merge to Main:** Once production acceptance is verified, merge `deploy-stocksmart-live` into `main`.
