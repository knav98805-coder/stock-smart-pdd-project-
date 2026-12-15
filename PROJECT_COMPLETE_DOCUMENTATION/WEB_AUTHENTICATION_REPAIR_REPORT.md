# StockSmart AI — Web Authentication Repair & Hardening Report

## 1. Original Authentication Architecture
- **Web (`src/`):** `src/lib/supabase/client.ts` -> `src/lib/api/authApi.ts` -> `src/hooks/useAuth.tsx` (`AuthProvider`) -> `src/App.tsx` -> `Login.tsx` / `Signup.tsx` / `ResetPassword.tsx` -> `RetailDashboard.tsx`.
- **Mobile (`mobile/`):** `mobile/src/lib/supabase.ts` (`AsyncStorage`, `detectSessionInUrl: false`) -> `mobile/src/lib/api/authApi.ts` (`stocksmart://auth/callback`, `WebBrowser.openAuthSessionAsync`) -> `mobile/src/context/AuthContext.tsx` (deep-link PKCE + `token_hash` + `PASSWORD_RECOVERY` + error mapping).

---

## 2. Exact Root Causes of Web Authentication Issues
1. **Default Supabase Client Auth Config (`src/lib/supabase/client.ts`):** `createClient(supabaseUrl, supabaseKey)` lacked explicit `auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, flowType: 'pkce' }`.
2. **Incomplete OAuth / Recovery / Email Callback Handling (`src/hooks/useAuth.tsx` & `src/App.tsx`):**
   - `useAuth.tsx` only checked `window.location.hash.includes('error=')` and ignored query-string OAuth errors (`?error=access_denied`, `?error_description=...`) returned by Google OAuth / PKCE.
   - `useAuth.tsx` had no fallback PKCE `exchangeCodeForSession(code)` or `verifyOtp({ token_hash, type })` handling and did not clean `?code=` / `#access_token=` from the URL bar after establishing a session.
   - `useAuth.tsx` and `App.tsx` did not track `PASSWORD_RECOVERY` events (`isPasswordRecoveryMode`), so password reset links landing on `/` could drop users into `RetailDashboard` instead of `<ResetPassword />`.
3. **Email Normalization & Duplicate Account Feedback (`src/lib/api/authApi.ts`, `src/pages/Signup.tsx`):**
   - Web `signIn`, `signUp`, `resendVerification`, and `resetPasswordForEmail` did not `.trim().toLowerCase()` emails (unlike Mobile).
   - `Signup.tsx` did not detect Supabase's empty `identities` array for already-registered emails.
4. **Auth UI/UX Gaps (`Login.tsx`, `Signup.tsx`, `ResetPassword.tsx`):**
   - Missing password visibility toggles (`Eye` / `EyeOff`).
   - Resend verification success in `Login.tsx` was previously rendered inside the red error banner (`errorMsg`) instead of a green `role="status"` confirmation banner.
   - `ResetPassword.tsx` did not display an auth-loading state while restoring a recovery session.

---

## 3. Files Inspected & Modified
- **Inspected (Read-Only Preserved):** `mobile/src/lib/supabase.ts`, `mobile/src/lib/api/authApi.ts`, `mobile/src/context/AuthContext.tsx`, `supabase/config.toml`, `.env*` variable names, `testing/web-e2e/pages/LoginPage.js`, `src/lib/api/authApi.test.ts`.
- **Modified:**
  - `src/lib/supabase/client.ts` — Explicit PKCE + `detectSessionInUrl` + `persistSession` + `autoRefreshToken`.
  - `src/lib/api/authApi.ts` — Added `getSafeWebRedirectUrl()` (open-redirect protection), email normalization, `/auth/callback` redirect for Google OAuth & signup/resend, and `/reset-password` redirect for recovery.
  - `src/hooks/useAuth.tsx` — Added query + hash error parsing, friendly error mapping (`mapAuthCallbackError`), PKCE `code` & `token_hash` fallback exchange, URL cleanup, `PASSWORD_RECOVERY` state (`isPasswordRecoveryMode`), `clearError()`, and `clearRecoveryMode()`.
  - `src/App.tsx` — Added loading message (`Restoring secure session...`), `isPasswordRecoveryMode` routing to `<ResetPassword />`, and clean error recovery (`Return to Sign In`).
  - `src/pages/Login.tsx`, `src/pages/Signup.tsx`, `src/pages/ResetPassword.tsx` — Added password visibility toggles, duplicate-submit guards, green `role="status"` resend confirmation, existing-account detection, and 6-character minimum password check while preserving all Selenium locators.
- **Created:**
  - `src/lib/api/__tests__/webAuthFlow.test.tsx` (11 automated Vitest + Testing Library tests).

---

## 4. Flow Explanations
- **Google OAuth Flow:** Click `Continue with Google` -> `authApi.signInWithGoogle()` -> `supabase.auth.signInWithOAuth` (`redirectTo: <origin>/auth/callback`) -> Google consent -> Supabase `/auth/v1/callback` -> `<origin>/auth/callback?code=...` -> `detectSessionInUrl` / `useAuth` PKCE `exchangeCodeForSession(code)` -> URL cleaned to `/` -> `onAuthStateChange` admits user to `RetailDashboard`.
- **Email Verification Flow:** `signUp` sends `emailRedirectTo: <origin>/auth/callback` -> user clicks link -> `useAuth` processes `?code=` / `token_hash` / `#access_token=` or maps expired/already-confirmed errors cleanly -> `Login.tsx` / `Signup.tsx` resend button shows green `role="status"` confirmation.
- **Password Reset Flow:** `Login.tsx` Forgot Password -> `resetPasswordForEmail` (`redirectTo: <origin>/reset-password`) -> `useAuth` detects `PASSWORD_RECOVERY` or `/reset-password` -> `ResetPassword.tsx` validates `>= 6` chars + match -> `updatePassword` -> `clearRecoveryMode()`.
- **Session Persistence:** `persistSession: true` + `autoRefreshToken: true` + `AuthProvider` `isLoading` gate prevents flashing `<Login />` before `getSession()` resolves on browser refresh.

---

## 5. Verification Results
- **Web TypeScript (`npm run lint`):** Exited `0`.
- **Mobile TypeScript (`mobile/npx tsc --noEmit`):** Exited `0` (mobile auth completely preserved).
- **Vitest (`npx vitest run`):** `21` passed files, `133` passed tests (`0` failures), including all `11` new tests in `src/lib/api/__tests__/webAuthFlow.test.tsx`.
- **Production Build (`npm run build`):** Exited `0` (`dist/server.cjs` 8.0kb).
- **External Provider Note:** Real Google OAuth consent and real inbox email clicks require the external dashboard allowlist settings documented in `WEB_AUTHENTICATION_CONFIGURATION_GUIDE.md` (cannot be modified from local repo).
