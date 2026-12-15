# StockSmart AI — Security Audit & Risk Assessment

## 1. Implemented Security Controls (Verified in Source)
| Domain | Implementation | Source Location | Status |
|---|---|---|---|
| **HTTP Security Headers** | `helmet()` in Express + `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection` in Vercel | `server.ts`, `vercel.json` | Implemented |
| **API Rate Limiting** | `express-rate-limit` (200 req / 15 min on `/api/`) + DB-backed 50 req/day/store AI quota | `server.ts`, `20261116020000_phase23_ai_rate_limiting.sql` | Implemented |
| **Payload Size & XSS** | `express.json({ limit: '10mb' })`, `xss-clean`, 32KB streaming byte cap in `ai-assistant` | `server.ts`, `supabase/functions/ai-assistant/index.ts` | Implemented |
| **Authentication** | Supabase GoTrue JWT (`persistSession: true`, `autoRefreshToken: true`); Edge Function validates `supabase.auth.getUser()` | `src/lib/supabase/client.ts`, `supabase/functions/ai-assistant/index.ts` | Implemented |
| **Multi-Tenant RLS** | RLS enabled on all 18 tables (`owner_id = auth.uid()` or `has_store_role(store_id, roles)`) | `supabase/migrations/*.sql` | Implemented |
| **Column & Trigger Guards** | `REVOKE INSERT/UPDATE` on financial/stock columns + `SECURITY INVOKER` `guard_direct_*` triggers | `20261116010000_phase22_harden_rls_and_stored_procedures.sql`, `20261119000000_fix_trigger_guard_record_types.sql` | Implemented |
| **Atomic Stored Procedures** | `SECURITY DEFINER` RPCs with `SET search_path = ''` and `FOR UPDATE` locks | `supabase/migrations/20261116010000_phase22_*.sql` | Implemented |
| **Secret Isolation** | `HF_TOKEN` and `SUPABASE_SERVICE_ROLE_KEY` stay strictly in server/Edge Function secrets; only `VITE_*` / `EXPO_PUBLIC_*` anon keys in clients | `supabase/functions/ai-assistant/index.ts`, `testing/security/scripts/securityAuditor.js` | Implemented |

---

## 2. Identified Observations & Limitations
1. **CORS Wildcard Fallback (`server.ts`):** `origin: process.env.APP_URL || '*'` allows `*` if `APP_URL` is unset in production Express deployments; setting `APP_URL` in production restricts origins.
2. **Legacy Serverless Stubs (`api/khata.ts`, `api/loyalty.ts`):** These unauthenticated Vercel serverless handlers use in-memory state (`let khataStore = []`) and are bypassed by the real Supabase RPCs; they should be deprecated or authenticated if ever exposed directly.
3. **NPM Audit (`testing/security/scripts/securityAuditor.js`):** Root `package.json` includes `"overrides": { "unzipper": "^0.12.5" }` resolving `GHSA-2756-j7rr-9464`, yielding `0` Critical / `0` High vulnerabilities (`npm audit --audit-level=high` exit `0`).
4. **Prompt Injection Defense (`ai-assistant`):** System instructions isolate `[SERVER-VERIFIED STORE METRICS]` from `[USER INQUIRY]` and enforce a 500-character query limit before consuming daily quota.

---

## 3. 4-Level Security Summary for Viva
- **Level 1 (Beginner):** Only logged-in shopkeepers and invited staff can see or change their own shop's data, and nobody can fake stock numbers or credit balances from the browser.
- **Level 2 (Technical):** Defense-in-depth combines JWT auth, RLS tenant policies, column-level privilege revocation, trigger guards, parameterized `SECURITY DEFINER` RPCs (preventing SQL injection and race conditions), and Helmet/rate-limiting middleware.
- **Level 3 (Actual Code):** `testing/security/scripts/securityAuditor.js` automatically verifies secret isolation, SAST patterns, `npm audit`, `server.ts` middleware, and PostgreSQL trigger/column guards in CI.
- **Level 4 (Viva Answer):** *"Even if a malicious user extracts the public Supabase anon key and crafts a raw `UPDATE products SET stock_level = 9999` REST call, PostgreSQL blocks it at three independent layers: RLS, column-level `REVOKE UPDATE`, and `SECURITY INVOKER` trigger guards. Only atomic `SECURITY DEFINER` RPCs can mutate stock or Khata balances."*
