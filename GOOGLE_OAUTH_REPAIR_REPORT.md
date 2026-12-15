# StockSmart AI — Google OAuth Repair Report

## Summary of Changes Implemented

1. **`src/lib/supabase/client.ts`:**
   - Changed `detectSessionInUrl: true` to `detectSessionInUrl: false` (matching `mobile/src/lib/supabase.ts`) while preserving `autoRefreshToken: true`, `persistSession: true`, and `flowType: 'pkce'`.
   - Eliminates background PKCE `_initialize()` racing against `useAuth.tsx`.

2. **`src/hooks/useAuth.tsx`:**
   - Implemented `processUrlCallbackOnce()` with a module-level single-flight lock (`inFlightCallbackPromise`, `inFlightCallbackUrl`, `processedCallbackUrls`) so `React.StrictMode` double-mount or concurrent renders never exchange the same PKCE `?code=` twice.
   - Added explicit support for:
     - Query/hash errors (`?error=`, `#error_description=`) with user-friendly mapping (`mapAuthCallbackError`).
     - PKCE `?code=...` exchange (`exchangeCodeForSession(code)`) with a `getSession()` re-check fallback before surfacing an error.
     - Email OTP `?token_hash=...&type=...` verification (`verifyOtp`).
     - Implicit `#access_token=...&refresh_token=...` session establishment (`setSession`).
   - Strips `/auth/callback` and sensitive query/hash parameters via `window.history.replaceState` **only after** callback processing completes.
   - Preserves `PASSWORD_RECOVERY` event handling (`isPasswordRecoveryMode`) and `SIGNED_OUT` cleanup.

3. **`src/lib/api/__tests__/webAuthFlow.test.tsx`:**
   - Added `React.StrictMode` single-flight PKCE test (`expect(exchangeCodeForSession).toHaveBeenCalledTimes(1)`) and implicit `#access_token` `setSession` test (`13` total tests in `webAuthFlow.test.tsx`).

4. **Mobile Preservation:**
   - Zero changes to `mobile/`. `mobile/npx tsc --noEmit` exits `0`.
