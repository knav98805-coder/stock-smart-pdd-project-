# StockSmart AI — Project Overview

## 1. Project Overview & Purpose
**StockSmart AI** is a cloud-based, hyperlocal retail inventory management, Point of Sale (POS), smart expiry clearance, Digital Khata (credit ledger), and demand forecasting platform designed for Indian Kirana stores, grocery shops, supermarkets, pharmacies, bakeries, and convenience stores.

- **Level 1 (Beginner):** Think of StockSmart AI as a digital brain and billing counter for a neighborhood shop. Instead of writing sales and credit ("udhaar") in paper notebooks and guessing when milk or bread will expire or run out, the shopkeeper scans barcodes on a web browser or Android phone, tracks stock in real time, gets automatic expiry discount suggestions, and lets nearby customers buy near-expiry items at a discount.
- **Level 2 (Technical):** StockSmart AI is a multi-tenant, multi-client (React 19 SPA + Expo React Native Android app) retail operations platform backed by an Express/Vercel API layer and Supabase (PostgreSQL + GoTrue Auth + PostgREST + Realtime + Deno Edge Functions), enforcing store-level isolation via Row Level Security (RLS) and `SECURITY DEFINER` stored procedures.
- **Level 3 (Actual StockSmart AI Implementation):**
  - Web entry: `src/App.tsx` renders `/marketplace` (`CustomerMarketplace.tsx`), `/reset-password` (`ResetPassword.tsx`), `Login.tsx` / `Signup.tsx`, and the authenticated `RetailDashboard.tsx` inside `InventoryProvider`.
  - Mobile entry: `mobile/App.tsx` wraps 17 screens across `RootStack`, `MainTabNavigator` (`Dashboard`, `POS`, `Inventory`, `Forecasts`, `More`), and `MoreStackNavigator` (`DigitalKhata`, `Invoices`, `Suppliers`, `Marketplace`, `Notifications`, `RBAC`).
  - Express production server: `server.ts` serves `dist/` static assets, `/api/health`, `/api/ready`, Helmet security headers, CORS, compression, and IP rate limiting.
- **Level 4 (How to Explain to a Viva Examiner):** *"StockSmart AI is a hyperlocal retail intelligence platform for local Kirana stores and supermarkets. It unifies web and Android POS billing, FEFO expiry-based dynamic discounting, Digital Khata credit ledgers, RBAC staff management, and rule-based demand forecasting on top of a single multi-tenant Supabase PostgreSQL backend protected by Row Level Security and atomic stored procedures."*

---

## 2. Problem Statement & Traditional E-Commerce / Retail Gaps
Traditional retail and e-commerce systems suffer from:
1. **Manual Paper Ledgers & Stockouts:** Small shops lose sales because they only notice empty shelves after a customer asks.
2. **Perishable Waste:** Dairy, bakery, and produce expire before being sold because there is no batch-level expiry tracking or automated markdown pricing.
3. **Disconnected Billing & Inventory:** Standalone billing machines do not update stock levels, GST breakdowns, or customer credit ledgers atomically.
4. **Lack of Multi-Role Accountability:** Sharing one owner login with cashiers and inventory clerks risks unauthorized stock or balance tampering.
5. **No Hyperlocal Clearance Channel:** Consumers cannot discover discounted near-expiry fresh goods from nearby stores.

---

## 3. How StockSmart AI Solves These Problems
| Problem | StockSmart AI Solution | Implemented Module |
|---|---|---|
| Stockouts & overstock | 7d/14d/30d sales velocity + weighted 5-component demand forecaster & reorder PO generator | `src/lib/forecaster.ts`, `src/lib/services/forecastService.ts`, `src/components/SmartReorderPO.tsx` |
| Perishable waste | Batch expiry tracking + deterministic clearance discount engine + `/marketplace` | `src/lib/services/discountEngine.ts`, `src/components/expiry/ExpiryDashboard.tsx`, `src/pages/CustomerMarketplace.tsx` |
| Non-atomic billing | Atomic `process_sale` PostgreSQL RPC deducting stock, logging movement, and recording sale | `src/lib/services/salesService.ts`, `supabase/migrations/20261116010000_phase22_harden_rls_and_stored_procedures.sql` |
| Credit ("Udhaar") tracking | Digital Khata customer ledger + atomic `process_khata_transaction` RPC | `src/components/DigitalKhata.tsx`, `src/lib/services/khataService.ts` |
| Staff permission risk | Multi-tenant RBAC (`manager`, `cashier`, `inventory_clerk`) + `has_store_role` RLS | `src/components/RBACDashboard.tsx`, `supabase/migrations/20260831000000_phase17_rbac.sql` |

---

## 4. Target Users & Roles
1. **Store Owner / Admin:** Full access to all modules, store creation/switching (`StoreSelector.tsx`), RBAC staff invitations (`RBACDashboard.tsx`), AI Morning Briefing, procurement POs, and analytics.
2. **Manager / Cashier / Inventory Clerk (`store_staff`):** Role-scoped access enforced in PostgreSQL via `has_store_role(store_id, allowed_roles)`.
3. **Hyperlocal Customer:** Publicly browses discounted near-expiry and fresh products at `/marketplace` (`CustomerMarketplace.tsx` / `MarketplaceScreen.tsx`). *(Note: Seller/marketplace onboarding is store-owner driven; there is no separate third-party seller portal beyond store owners managing their own store.)*

---

## 5. High-Level System Architecture

```mermaid
flowchart LR
  Web["React 19 Web SPA (Vite + Tailwind)"] -->|"Supabase JS SDK (JWT + Anon Key)"| SupaAuth["Supabase Auth (GoTrue)"]
  Web -->|"PostgREST / RPC / Realtime"| PG[("Supabase PostgreSQL + RLS")]
  Web -->|"functions.invoke('ai-assistant')"| Edge["Supabase Edge Function (Deno)"]
  Web -->|"GET /api/health, /api/ready"| Express["Express Server (server.ts) / Vercel"]
  Mobile["Expo React Native Android App"] -->|"Supabase JS SDK"| SupaAuth
  Mobile -->|"PostgREST / RPC / Realtime"| PG
  Edge -->|"check_and_increment_ai_quota + get_store_ai_metrics"| PG
  Edge -->|"HTTPS Chat Completions"| HF["Hugging Face Router (Llama-3.1-8B / Mistral-7B)"]
```

---

## 6. Feature Implementation Status (Verified)
- **Fully Implemented:** Supabase Auth (Email/Password, Signup, Password Reset, Email Verification), Multi-store tenancy, Product CRUD, Batch & Expiry Management, POS Billing + GST Tax + Invoice Generation, Digital Khata & Loyalty, Procurement Purchase Orders, RBAC (`store_staff`), Hybrid AI Briefing/Assistant (Edge Function + local deterministic fallback), Hyperlocal Marketplace (`/marketplace`), Web & Mobile clients.
- **Legacy / Stub Serverless Endpoints:** `api/khata.ts` (in-memory array) and `api/loyalty.ts` (empty array) exist as legacy Vercel serverless routes, while the production Web and Mobile clients use Supabase PostgreSQL RPCs directly.
- **Not Implemented:** Ollama local LLM is **not** integrated; forecasting uses deterministic statistical/rule-based heuristics rather than trained ML model weights.
