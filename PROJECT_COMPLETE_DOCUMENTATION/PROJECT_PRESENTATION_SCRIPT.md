# StockSmart AI — Presentation Script & Viva Defense Guide

## 1. Two-Minute Introduction
> *"Good morning/afternoon, respected examiners. My project is **StockSmart AI**, a cloud-based hyperlocal retail inventory management, Point of Sale, and retail intelligence platform built for Indian Kirana stores, supermarkets, pharmacies, and bakeries.*
>
> *Small neighborhood stores lose revenue in two ways: stockouts of fast-moving staples and spoilage of perishable dairy or bakery items. StockSmart AI solves both by unifying a **React 19 Web Dashboard** and an **Expo React Native Android App** on top of a single **Supabase PostgreSQL** backend.*
>
> *Key implemented capabilities include barcode-enabled POS billing with GST invoicing, FEFO batch expiry tracking with automated clearance discount recommendations, a public Hyperlocal Marketplace (`/marketplace`) for discounted near-expiry goods, Digital Khata credit ledgers, RBAC staff management, and an AI Retail Assistant backed by a Supabase Edge Function calling Hugging Face's Llama-3.1-8B model with database-enforced rate limits. Every financial and stock mutation is protected by PostgreSQL Row Level Security and atomic `SECURITY DEFINER` RPCs, and the entire platform is verified by 8 automated GitHub Actions CI/CD workflows."*

---

## 2. Five-Minute Project Explanation
1. **Problem & Motivation (1 min):** Paper ledgers, unmonitored expiry dates, and lack of multi-role staff controls in local retail.
2. **Architecture (1.5 min):** Web SPA (React 19, TypeScript, Vite, Tailwind CSS) + Android App (Expo, React Native, React Navigation) + Express/Vercel API layer (`server.ts`, `vercel.json`) + Supabase (GoTrue Auth, PostgreSQL with 18 tables, RLS, Edge Functions).
3. **Core Modules & Algorithms (1.5 min):**
   - `process_sale` RPC with FEFO batch deduction and `idempotency_key`.
   - `discountEngine.ts` tiered expiry clearance (Critical 0–3d -> 40%–60%, Urgent 4–7d -> 25%–35%).
   - `forecaster.ts` & `forecastService.ts` 7d/14d/30d velocity and 5-component weighted ensemble forecast.
   - `ai-assistant` Edge Function calling Hugging Face `Llama-3.1-8B-Instruct` with `get_store_ai_metrics` ground truth and 50/day DB quota.
4. **Security & DevOps (1 min):** 3-layer DB protection (RLS + column `REVOKE` + trigger guards), Vitest (122 tests), Selenium (18 tests), k6 (100 VUs), Security Auditor, and Docker Node 24 verification.

---

## 3. Ten-Minute Detailed Technical Presentation Outline
1. **Minutes 0–2:** Problem Statement, Target Personas, Hyperlocal Retail Scope.
2. **Minutes 2–4:** Cloud & Multi-Tenant Database Architecture (18 tables, `store_id` isolation, `has_store_role`, ER diagram).
3. **Minutes 4–6:** Algorithms Deep Dive (`forecaster.ts` formulas, `discountEngine.ts`, `taxService.ts` GST decomposition, FEFO `process_sale`).
4. **Minutes 6–8:** Hybrid AI Architecture (Supabase Edge Function `ai-assistant`, JWT + 32KB cap + `check_and_increment_ai_quota` + Hugging Face Router + deterministic fallback; clarifying Ollama is not used).
5. **Minutes 8–10:** Security Hardening, Testing Pyramid (Vitest, Selenium, Appium, k6), and Live Demo.

---

## 4. Live Demo Script
1. **API Health & Readiness:** Open `/api/health` and `/api/ready` to show JSON health and Supabase readiness.
2. **Public Hyperlocal Marketplace (`/marketplace`):** Show public customer discovery of discounted near-expiry products without login.
3. **Authentication & Dashboard:** Log in at `/` -> show KPIs, `StoreSelector`, and `NotificationBell`.
4. **Inventory & Expiry Clearance:** Open `InventoryDashboard` -> `ExpiryDashboard` -> trigger `DiscountRecommendationModal`.
5. **POS Checkout & GST Invoice:** Scan/select product in `POSDashboard` -> complete sale -> show `InvoiceModal` with CGST/SGST and deducted stock.
6. **Digital Khata & AI Briefing:** Record a Khata credit/payment -> open `AIMorningBriefing` to show verified metrics summary.

---

## 5. Handling Difficult Examiner Questions
- **"Is your demand forecasting real Machine Learning?"**  
  *Answer:* "No—and we explicitly distinguish that in our architecture. `forecaster.ts` uses a deterministic 5-component weighted heuristic inspired by Prophet, XGBoost, CatBoost, LightGBM, and LSTM signals. We chose deterministic TypeScript heuristics because local Kirana stores start with sparse data where heavy neural networks overfit, and deterministic math runs in sub-millisecond time without GPU hosting."
- **"What stops a hacker with your public Supabase Anon Key from modifying product stock?"**  
  *Answer:* "Three PostgreSQL layers: RLS policies restrict rows to the user's store, `REVOKE INSERT/UPDATE` removes direct write grants on stock and balance columns, and `SECURITY INVOKER` trigger guards reject direct mutations. Stock and Khata balances can only change inside audited `SECURITY DEFINER` RPCs."
- **"Are you using Ollama?"**  
  *Answer:* "No. Our AI runs server-side in a Supabase Deno Edge Function (`ai-assistant`) calling Hugging Face's Serverless Inference Router (`Llama-3.1-8B-Instruct` with `Mistral-7B` fallback), backed by a PostgreSQL daily quota and a local deterministic fallback."
