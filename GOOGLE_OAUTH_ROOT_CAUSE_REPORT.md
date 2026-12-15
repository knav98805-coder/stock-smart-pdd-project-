# StockSmart AI — Google OAuth Root Cause Report

## 1. Failure Symptom
- Opening `https://project-try-1-main.vercel.app/`, clicking **Continue with Google**, and selecting a Google account succeeded on Google's side, **but the user was not reliably redirected into the authenticated StockSmart AI dashboard** upon returning from Google/Supabase.

## 2. Exact Root Causes Identified in Source Code & Configuration

### Root Cause 1 (Code): PKCE Code Exchange Race Condition & Double Exchange (`src/lib/supabase/client.ts` + `src/hooks/useAuth.tsx`)
- `src/lib/supabase/client.ts` previously set `detectSessionInUrl: true` with `flowType: 'pkce'`, causing `@supabase/supabase-js` `createClient()` to automatically start an asynchronous background PKCE code exchange (`?code=...`) immediately at module import time.
- Simultaneously, `src/hooks/useAuth.tsx` mounted (twice in `React.StrictMode` during dev, or concurrently with `createClient()`'s background `_initialize()`), read `?code=...` from `window.location.search`, called `supabase.auth.exchangeCodeForSession(code)` again, and stripped `?code=` via `window.history.replaceState(...)`.
- Because PKCE authorization codes and `code_verifier` entries in `localStorage` are single-use, racing `detectSessionInUrl: true` against `useAuth.tsx`'s `exchangeCodeForSession(code)` (or stripping `?code=` mid-flight) caused `exchangeCodeForSession` to fail and trigger the `"Authentication Error"` screen instead of admitting the user to `RetailDashboard`.
- Additionally, `useAuth.tsx` lacked a fallback `setSession()` handler for implicit `#access_token=...&refresh_token=...` fragments when `detectSessionInUrl: false`.

### Root Cause 2 (External Dashboard Allowlist Dependency — Supabase & Google Cloud Console)
- `src/lib/api/authApi.ts` sends `redirectTo: ${window.location.origin}/auth/callback` (`https://project-try-1-main.vercel.app/auth/callback`).
- In Supabase Dashboard (`dsshzxopmfxzzihhiopi`), if **Authentication → URL Configuration → Redirect URLs** does not explicitly allowlist `https://project-try-1-main.vercel.app/auth/callback` (or `https://project-try-1-main.vercel.app/**`), or if **Site URL** is still `http://127.0.0.1:3000`, Supabase rejects the redirect URL and redirects to `localhost` or root `/`.
- In Google Cloud Console, the OAuth 2.0 Client must list `https://dsshzxopmfxzzihhiopi.supabase.co/auth/v1/callback` under **Authorized redirect URIs**.

### Verified Non-Issues (Ruled Out)
- **New Google User Profile / Dashboard Access:** `RetailDashboard.tsx` (lines 176–182) and `InventoryContext.tsx` handle `storesList.length === 0` gracefully without crashing or blocking dashboard access, and `StoreSelector.tsx` allows a new store owner to create their first store without auto-granting admin privileges.
- **Mobile Authentication:** `mobile/src/lib/supabase.ts` already used `detectSessionInUrl: false` with a single-flight `handleUrl` parser in `mobile/src/context/AuthContext.tsx`, which explains why mobile Google OAuth worked while web raced.
