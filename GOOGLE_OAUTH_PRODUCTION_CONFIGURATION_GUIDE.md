# StockSmart AI — Google OAuth Production Configuration Guide

Apply these exact settings in **Supabase Dashboard**, **Google Cloud Console**, and **Vercel** for `https://project-try-1-main.vercel.app/` (Production Supabase ref: `dsshzxopmfxzzihhiopi`).

## 1. Supabase Dashboard (`dsshzxopmfxzzihhiopi`)
Navigate to **Authentication → URL Configuration**:
- **Site URL:** `https://project-try-1-main.vercel.app`
- **Redirect URLs (Allowlist):**
  - `https://project-try-1-main.vercel.app`
  - `https://project-try-1-main.vercel.app/**`
  - `https://project-try-1-main.vercel.app/auth/callback`
  - `https://project-try-1-main.vercel.app/reset-password`
  - `http://localhost:3000/**`
  - `stocksmart://auth/callback` *(preserve Android mobile)*
  - `stocksmart://reset-password` *(preserve Android mobile)*

Navigate to **Authentication → Providers → Google**:
- **Enable Google:** `ON`
- **Client ID & Client Secret:** Paste from Google Cloud Console (never expose in `VITE_*` variables).

## 2. Google Cloud Console (OAuth 2.0 Client ID)
- **Authorized JavaScript origins:**
  - `https://project-try-1-main.vercel.app`
  - `http://localhost:3000`
- **Authorized redirect URIs:**
  - `https://dsshzxopmfxzzihhiopi.supabase.co/auth/v1/callback`
- **OAuth Consent Screen:** Publishing status set to **In production** (or your Google test account added under **Test users**).

## 3. Vercel Production Environment Variables
- `VITE_SUPABASE_URL` = `https://dsshzxopmfxzzihhiopi.supabase.co`
- `VITE_SUPABASE_ANON_KEY` = your production Supabase anon/publishable key
- **Never** set `SUPABASE_SERVICE_ROLE_KEY` as a `VITE_*` variable.
