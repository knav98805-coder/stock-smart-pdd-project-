# StockSmart AI — Phase 5: Supabase Post-OAuth Redirect Investigation

**Date:** 2026-12-15  
**Production Web URL:** `https://project-try-1-main.vercel.app/`  
**Production Supabase Project:** `dsshzxopmfxzzihhiopi`  
**Status:** **ROOT CAUSE ESTABLISHED** — External Supabase Dashboard URL Configuration (`Site URL` & `Redirect URLs` allowlist) is rejecting `https://project-try-1-main.vercel.app/auth/callback` and falling back to `http://localhost:3000`. Real Google OAuth login remains **PENDING** until the allowlist is updated in the Supabase Dashboard and a real Google account completes sign-in.

---

## Summary of Required Findings

| # | Investigation Item | Result | Summary |
|---|---|---|---|
| 1 | Actual `redirectTo` value | **VERIFIED** | `https://project-try-1-main.vercel.app/auth/callback` via `getSafeWebRedirectUrl('/auth/callback')` in `src/lib/api/authApi.ts`. |
| 2 | Is `redirect_to` correctly encoded? | **YES** | `@supabase/supabase-js` URL-encodes `redirect_to` in `/auth/v1/authorize`; probing `redirect_to=https%3A%2F%2Fproject-try-1-main.vercel.app%2Fauth%2Fcallback` returns `HTTP 302` to `accounts.google.com`. |
| 3 | Does Supabase allowlist permit the destination? | **NO (ROOT CAUSE)** | Live `dsshzxopmfxzzihhiopi` Auth logs (`2026-12-15T15:20:07Z`) prove `https://project-try-1-main.vercel.app/auth/callback`, `https://project-try-1-main.vercel.app`, and `https://project-try-1-main.vercel.app/reset-password` all fell back to `referer: http://localhost:3000`, whereas `http://localhost:5173/auth/callback` was accepted (`referer: http://localhost:5173/auth/callback`). |
| 4 | Does the callback route exist? | **YES** | `vercel.json` rewrites `/(.*)` to `/index.html`, and `AuthProvider` (`src/hooks/useAuth.tsx`) handles `/auth/callback` directly before replacing history to `/`. |
| 5 | Is PKCE exchange correctly implemented? | **YES** | `client.ts` sets `flowType: 'pkce'`, `detectSessionInUrl: false`; `processUrlCallbackOnce()` in `src/hooks/useAuth.tsx` runs a single-flight `exchangeCodeForSession(code)` with `getSession()` fallback and safe `[StockSmart Auth]` stage logging. |
| 6 | Can profile initialization block navigation? | **NO** | `App.tsx` renders `<RetailDashboard />` immediately when `isAuthenticated` is true; `RetailDashboard.tsx` (`fetchAllData`) and `InventoryContext.tsx` handle `storesList.length === 0` without blocking or redirecting back to login. |
| 7 | Exact root cause | **ESTABLISHED** | Production Supabase project `dsshzxopmfxzzihhiopi` has `Site URL` set to `http://localhost:3000` and lacks `https://project-try-1-main.vercel.app/**` (and `/auth/callback`) in **Redirect URLs**. |
| 8 | Minimal repair required | **CODE DONE / DASHBOARD PENDING** | Added zero-secret `[StockSmart Auth]` stage logging to `src/hooks/useAuth.tsx`. Manual Supabase Dashboard **URL Configuration** update is required next. |

---

## 1. Evidence: Live Production Supabase Auth Logs (`dsshzxopmfxzzihhiopi`)

Querying read-only production Auth logs via `npx supabase logs --remote=dsshzxopmfxzzihhiopi --service auth` revealed two decisive facts:

1. **Google OAuth succeeds inside Supabase, then redirects to `http://localhost:3000`:**
   - Recent `/callback` events on `2026-12-15T12:28:21Z`, `12:29:33Z`, and `12:31:02Z` recorded `GET /callback`, `status: 302`, `action: login`, `provider: google`, `referer: http://localhost:3000`.
   - Zero `/callback` or `/authorize` log entries in the last 24h contained `vercel` (`vercel matches: 0`).
2. **Allowlist probe (`2026-12-15T15:20:07Z`) confirmed `vercel.app` is NOT allowlisted:**
   - `GET /auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fproject-try-1-main.vercel.app%2Fauth%2Fcallback` → GoTrue logged `referer: http://localhost:3000` (silently fell back to `Site URL`).
   - `GET /auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fproject-try-1-main.vercel.app` → GoTrue logged `referer: http://localhost:3000`.
   - `GET /auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fproject-try-1-main.vercel.app%2Freset-password` → GoTrue logged `referer: http://localhost:3000`.
   - `GET /auth/v1/authorize?provider=google&redirect_to=http%3A%2F%2Flocalhost%3A5173%2Fauth%2Fcallback` → GoTrue logged `referer: http://localhost:5173/auth/callback` (**accepted**).

Because GoTrue only redirects to `redirect_to` when it matches the project's **Redirect URLs** allowlist, every production Google login from `https://project-try-1-main.vercel.app/` was redirected back to `http://localhost:3000` after Google & Supabase completed authentication.

---

## 2. Code & Routing Verification

- **`src/lib/supabase/client.ts`**: Configured with `autoRefreshToken: true`, `persistSession: true`, `detectSessionInUrl: false`, `flowType: 'pkce'`.
- **`src/lib/api/authApi.ts`**: `signInWithGoogle()` calls `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: getSafeWebRedirectUrl('/auth/callback') } })`.
- **`src/hooks/useAuth.tsx`**: `processUrlCallbackOnce()` uses a module-level single-flight lock (`inFlightCallbackUrl`, `inFlightCallbackPromise`, `processedCallbackUrls`) so React StrictMode double-mounts never exchange the same PKCE `code` twice. History cleanup (`window.history.replaceState(null, '', cleanPath)`) only executes after `exchangeCodeForSession(code)` / `verifyOtp()` / `setSession()` finishes. Safe stage logging (`[StockSmart Auth]`) logs only stage names, `pathname`, and boolean flags (`hasCode`, `hasTokenHash`, `hasAccessToken`, `hasError`, `recovery`) — never tokens, codes, or cookies.
- **`vercel.json`**: Rewrites `/(.*)` to `/index.html`, ensuring `https://project-try-1-main.vercel.app/auth/callback?code=...` serves the React SPA with `200 OK`.
- **`src/App.tsx` & `src/components/RetailDashboard.tsx`**: Once `isAuthenticated` becomes true, `App.tsx` renders `<InventoryProvider><OnboardingWalkthrough /><RetailDashboard /></InventoryProvider>`. `RetailDashboard.fetchAllData()` checks `if (storesList.length > 0)` before calling `storeService.getCurrentStoreId()`, so a brand-new Google user with 0 stores is not blocked from entering the dashboard.

---

## 3. Required Manual Fix in Supabase Dashboard (Production `dsshzxopmfxzzihhiopi`)

Open **Supabase Dashboard → Project `dsshzxopmfxzzihhiopi` → Authentication → URL Configuration** and apply:

1. **Site URL:**
   - Set to: `https://project-try-1-main.vercel.app`
2. **Redirect URLs** (add all of the following):
   - `https://project-try-1-main.vercel.app`
   - `https://project-try-1-main.vercel.app/auth/callback`
   - `https://project-try-1-main.vercel.app/reset-password`
   - `https://project-try-1-main-*.vercel.app/**` (optional, for Vercel preview deployments)
   - Keep `http://localhost:5173/**` and `http://localhost:3000/**` if local development still uses them.
3. Click **Save**.

---

## 4. Verification Status

- **Code / Build / Unit Tests:** Verified locally (`npm run lint`, `npx vitest run`, `npm run build`).
- **Real Google OAuth Completion:** **NOT YET COMPLETED** — must be tested interactively with a real Google account on `https://project-try-1-main.vercel.app/` after saving the Supabase URL Configuration above.
