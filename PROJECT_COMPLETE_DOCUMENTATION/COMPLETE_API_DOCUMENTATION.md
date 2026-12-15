# StockSmart AI — Complete API Documentation

## 1. API Architecture Overview
StockSmart AI communicates through four verified API surfaces:
1. **Supabase Auth (GoTrue):** Session, login, signup, OAuth, and password recovery.
2. **Supabase PostgREST & PostgreSQL RPCs:** Direct table reads and atomic `SECURITY DEFINER` RPCs used by Web (`src/lib/services/*.ts`) and Mobile (`mobile/src/lib/api/*.ts`).
3. **Supabase Edge Functions (Deno):** `ai-assistant` calling Hugging Face Inference Router.
4. **Express (`server.ts`) & Vercel Serverless (`api/*.ts`):** Health/readiness probes and legacy endpoints.

---

## 2. Complete API & RPC Inventory

| API / Service | Provider | Endpoint / RPC | Method | Auth | Source Location | Feature |
|---|---|---|---|---|---|---|
| **Health Probe** | Express / Vercel | `/api/health` | `GET` | Public | `server.ts`, `api/health.ts` | Liveness check (`{ status: 'ok', architecture: 'supabase' }`) |
| **Readiness Probe** | Express / Vercel | `/api/ready` | `GET` | Public | `server.ts`, `api/ready.ts` | Checks Supabase env config (`200` or `503`) |
| **AI Assistant** | Supabase Edge Function | `functions.invoke('ai-assistant')` | `POST` | Bearer JWT | `src/lib/services/aiAssistantService.ts`, `supabase/functions/ai-assistant/index.ts` | Daily briefing & retail Q&A |
| **Hugging Face Router** | Hugging Face | `https://router.huggingface.co/v1/chat/completions` | `POST` | Server `HF_TOKEN` | `supabase/functions/ai-assistant/index.ts` | Llama-3.1-8B / Mistral-7B inference |
| **AI Quota Check** | Supabase RPC | `check_and_increment_ai_quota(p_store_id)` | `POST` | `service_role` | `supabase/functions/ai-assistant/index.ts` | Enforces 50 req/day/store |
| **AI Ground-Truth Metrics** | Supabase RPC | `get_store_ai_metrics(p_store_id)` | `POST` | Bearer JWT | `supabase/functions/ai-assistant/index.ts` | Aggregates stockouts, low-stock, today's sales |
| **Atomic POS Sale** | Supabase RPC | `process_sale(...)` | `POST` | Bearer JWT | `src/lib/services/salesService.ts`, `mobile/src/lib/api/salesApi.ts` | FEFO stock deduction + sale + movement |
| **Stock Adjustment** | Supabase RPC | `process_stock_adjustment(...)` | `POST` | Bearer JWT | `src/lib/services/inventoryService.ts`, `mobile/src/lib/api/inventoryApi.ts` | Add/deduct stock with idempotency |
| **Invoice Linking** | Supabase RPC | `link_sales_to_invoice(...)` | `POST` | Bearer JWT | `src/lib/services/invoiceService.ts` | Links POS sale rows to invoice |
| **Khata Transaction** | Supabase RPC | `process_khata_transaction(...)` | `POST` | Bearer JWT | `src/lib/services/khataService.ts`, `mobile/src/lib/api/khataApi.ts` | Atomic customer credit/debit update |
| **Loyalty Transaction** | Supabase RPC | `process_loyalty_transaction(...)` | `POST` | Bearer JWT | `src/lib/services/loyaltyService.ts` | Atomic points earn/redeem |
| **Send Purchase Order** | Supabase RPC | `send_purchase_order(...)` | `POST` | Bearer JWT | `src/lib/services/procurementService.ts` | Submits PO (`draft` -> `submitted`) |
| **Receive Purchase Order** | Supabase RPC | `receive_purchase_order(...)` | `POST` | Bearer JWT | `src/lib/services/procurementService.ts` | Receives PO items and increments stock |
| **Invite Staff (RBAC)** | Supabase RPC | `invite_staff_by_email(...)` | `POST` | Bearer JWT | `src/lib/services/rbacService.ts`, `mobile/src/lib/api/rbacApi.ts` | Invites manager/cashier/inventory_clerk |
| **Supabase Auth** | Supabase GoTrue | `/auth/v1/*` (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `signOut`) | `POST` | Anon Key / JWT | `src/lib/api/authApi.ts`, `mobile/src/lib/api/authApi.ts` | Authentication & JWT refresh |
| **Legacy Vercel Endpoints** | Vercel Serverless | `/api/ai-briefing`, `/api/khata`, `/api/loyalty` | `GET`/`POST` | Public (stub) | `api/ai-briefing.ts`, `api/khata.ts`, `api/loyalty.ts` | Legacy/in-memory stubs; not used by production Supabase flows |

---

## 3. Request–Response Lifecycle (4-Level Explanation)
- **Level 1 (Beginner):** When you tap "Complete Sale", your browser or phone sends a secure JSON message to Supabase asking the database to subtract the sold items and save the receipt.
- **Level 2 (Technical):** Every authenticated request includes `apikey: <VITE_SUPABASE_ANON_KEY>` and `Authorization: Bearer <JWT>`. PostgREST verifies the JWT signature and sets `auth.uid()` inside PostgreSQL so RLS policies and `SECURITY DEFINER` RPCs enforce store-level authorization.
- **Level 3 (Actual Code Example — `/api/ready` in `server.ts`):**
  - `GET /api/ready` returns `200` `{ "ready": true, "databaseConfigured": true, "architecture": "supabase", "timestamp": "..." }` when configured, or `503` `{ "ready": false, "databaseConfigured": false, "architecture": "supabase", "error": "Missing required Supabase environment configuration.", "timestamp": "..." }`.
- **Level 4 (Viva Answer):** *"We use REST over HTTPS with JSON payloads. Read operations go through Supabase PostgREST protected by RLS, while financial and inventory writes execute via atomic PostgreSQL RPCs so partial failures cannot corrupt stock or balances."*
