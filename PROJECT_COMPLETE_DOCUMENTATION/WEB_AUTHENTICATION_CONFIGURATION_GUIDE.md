# StockSmart AI — Web Authentication Configuration Guide

Use this checklist to ensure **Supabase Dashboard**, **Google Cloud Console**, **Vercel**, and **Local Development** match the repaired Web authentication flows (`/auth/callback` and `/reset-password`).

## 1. Supabase Dashboard (`Authentication -> URL Configuration`)
1. **Site URL:** Set to your production web URL:
   - `https://project-try-1-main.vercel.app`
2. **Redirect URLs (Allowlist):** Add ALL of the following exact/wildcard URLs:
   - `https://project-try-1-main.vercel.app`
   - `https://project-try-1-main.vercel.app/**`
   - `http://localhost:3000`
   - `http://localhost:3000/**`
   - `http://127.0.0.1:3000`
   - `http://127.0.0.1:3000/**`
   - `http://localhost:5173`
   - `http://localhost:5173/**`
   - `stocksmart://auth/callback` *(preserve Android mobile OAuth)*
   - `stocksmart://reset-password` *(preserve Android mobile password reset)*
3. **Providers -> Google:**
   - Enable Google provider.
   - Enter Google OAuth Client ID and Client Secret from Google Cloud Console (server-side in Supabase Dashboard only; never put Client Secret in `VITE_*`).

## 2. Google Cloud Console (`APIs & Services -> Credentials -> OAuth 2.0 Client IDs`)
1. **Authorized JavaScript origins:**
   - `https://project-try-1-main.vercel.app`
   - `http://localhost:3000`
   - `http://localhost:5173`
2. **Authorized redirect URIs (Supabase Callback):**
   - `https://dsshzxopmfxzzihhiopi.supabase.co/auth/v1/callback` *(Production Supabase project)*
   - `https://snzusxeilntsdabcziiq.supabase.co/auth/v1/callback` *(Staging Supabase project, if testing Google OAuth on staging)*
3. **OAuth Consent Screen:** Ensure Publishing Status is **In production** (or add test users under **Testing**).

## 3. Vercel (`Project Settings -> Environment Variables`)
Set for **Production** and **Preview** (using `VITE_` prefix only for public client config):
- `VITE_SUPABASE_URL` = your Supabase Project URL
- `VITE_SUPABASE_ANON_KEY` = your Supabase Anon / Publishable Key
- **Never** add `SUPABASE_SERVICE_ROLE_KEY` with a `VITE_` prefix.

## 4. Local Development (`.env`)
Ensure `.env` (gitignored) contains:
```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
PORT=3000
```
Mobile (`mobile/.env.local`) remains completely separate using `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## 5. Manual End-to-End Verification Checklist (After Dashboard Updates)
- [ ] Click **Continue with Google** on `https://project-try-1-main.vercel.app/` -> completes Google consent -> lands on authenticated `RetailDashboard`.
- [ ] Cancel Google consent -> returns to `/auth/callback?error=access_denied` -> displays `"Google sign-in was cancelled..."` card.
- [ ] Sign up with new email -> receive confirmation email -> click link -> session established.
- [ ] Click **Forgot your password?** -> click email recovery link -> lands on `/reset-password` -> sets new password -> signs in with new password.
- [ ] Refresh browser while signed in -> stays on `RetailDashboard` without flashing login screen.
