# StockSmart AI — Environment Configuration & Staging Isolation Guide

## 1. Environments Overview
- **Development (`local`)**: Local Vite/Express server (`npm run dev`) using `.env.local` (gitignored).
- **Staging (`staging`)**: Isolated non-production Supabase project for migration testing, authenticated Playwright E2E, and Android `staging` APK testing.
- **Production (`production`)**: Live Render Web Service (`deploy-stocksmart-live` / `main`) connected to production Supabase.

---

## 2. Required Environment Variables

### Web & Playwright
- `VITE_SUPABASE_URL`: Target Supabase project URL.
- `VITE_SUPABASE_ANON_KEY`: Public anon key for the target Supabase project (never `SUPABASE_SERVICE_ROLE_KEY`).
- `VITE_APP_ENV`: Set to `staging` in staging mode to enforce `[StockSmart Staging Guard]`.
- `STAGING_SUPABASE_URL`: Must match `VITE_SUPABASE_URL` when running authenticated Playwright E2E (`E2E_TEST_EMAIL`, `E2E_TEST_PASSWORD`, `E2E_TEST_PRODUCT_SKU`).

### Android (Expo / EAS)
- `EXPO_PUBLIC_APP_ENV`: Set to `staging` in `mobile/eas.json` `"staging"` profile.
- `EXPO_PUBLIC_SUPABASE_URL`: Staging Supabase project URL (required in staging mode; never falls back to production).
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: Staging Supabase anon key.

---

## 3. Secure Local Setup
1. Create `.env.local` (web) and `mobile/.env.local` (mobile) — both are excluded by `.gitignore`.
2. Populate only staging URLs, anon keys, and dedicated non-production test credentials.
3. Never commit `.env.local`, service-role keys, or passwords.

---

## 4. GitHub Actions Staging Secrets
Configure under **Repository Settings -> Secrets and variables -> Actions**:
- `STAGING_SUPABASE_URL`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `E2E_TEST_EMAIL`
- `E2E_TEST_PASSWORD`
- `E2E_TEST_PRODUCT_SKU`

---

## 5. EAS Staging Build Procedure
1. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in Expo EAS Environment Variables for the `staging` environment (or local `mobile/.env.local`).
2. Run:
   ```powershell
   cd mobile
   npx eas-cli build --platform android --profile staging
   ```
3. Install the generated `.apk` on your test device (`RMX5030`) via ADB or EAS download link.
