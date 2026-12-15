# StockSmart AI — Deployment & Live Website Verification

## 1. Verified URLs & Environments
| Environment | Verified URL / Artifact | Source Evidence | Status |
|---|---|---|---|
| **Production Website (Vercel)** | `https://project-try-1-main.vercel.app/` | `.vercel/project.json`, `PHASE28_VERCEL_LIVE_PRODUCTION_QA_REPORT.md` – `PHASE33_*` | Configured & documented in Phase 28–33 QA reports |
| **Production Health / Ready** | `https://project-try-1-main.vercel.app/api/health`, `https://project-try-1-main.vercel.app/api/ready` | `api/health.ts`, `api/ready.ts`, `vercel.json` | Serverless endpoints |
| **Local Development Web** | `http://localhost:3000` (`npm run dev` -> `tsx server.ts`) | `package.json`, `server.ts` | Local Vite HMR + Express |
| **Local Production Web** | `http://127.0.0.1:3000` (`npm run build && npm start`) | `package.json`, `dist/server.cjs` | Verified locally (HTTP `200` on `/`, `/api/health`, `/api/ready`) |
| **Android APK Build** | `mobile/android/app/build/outputs/apk/debug/app-debug.apk` + EAS profiles (`eas.json`) | `eas.json`, `mobile/android/` | Debug APK present locally; EAS preview APK configured |
| **GitHub Actions CI/CD** | `https://github.com/knav98805-coder/stock-smart-pdd-project-/actions` | `.github/workflows/*.yml` (8 workflows) | All 8 workflows green on `deploy-stocksmart-live` (`7f5c357`) |

---

## 2. Build, Run & Deployment Commands
```powershell
# Development (Vite middleware + Express on port 3000)
npm run dev

# Production Build (Vite frontend -> dist/ + esbuild server -> dist/server.cjs)
npm run build

# Start Production Server
$env:NODE_ENV="production"; $env:PORT="3000"; npm start

# Docker Multi-Stage Build & Run (Node 24 Alpine)
docker build --build-arg VITE_SUPABASE_URL=<url> --build-arg VITE_SUPABASE_ANON_KEY=<anon_key> -t stocksmart:local .
docker run -d -p 3000:3000 -e PORT=3000 -e VITE_SUPABASE_URL=<url> -e VITE_SUPABASE_ANON_KEY=<anon_key> stocksmart:local

# Android APK via EAS
cd mobile ; npx eas build --platform android --profile preview
```

---

## 3. Required Environment Variables (Names Only — No Secret Values)
- **Web / Express / Docker:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `PORT` (default `3000`), `NODE_ENV` (`production`), `APP_URL` (optional CORS origin).
- **Mobile (Expo / EAS):** `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- **Supabase Edge Function (`ai-assistant`):** `SUPABASE_URL`, `SUPABASE_ANON_KEY` / `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `HF_TOKEN`.
- **GitHub Actions Optional Deployment Secrets (`deploy.yml`):** `GCP_PROJECT_ID`, `GCP_SA_KEY`, `GCP_REGION`, `GCP_SERVICE`, `REGISTRY_USERNAME`, `REGISTRY_PASSWORD`.

---

## 4. CI/CD Workflows (`.github/workflows/`)
1. `ci.yml` — TypeScript & Vitest check.
2. `stocksmart-ci.yml` — Static analysis (Web & Mobile), Vitest, production build, security gate.
3. `web-e2e.yml` — Headless Chrome Selenium E2E (18 tests) + combined 8-sheet Excel analysis (`StockSmart_AI_E2E_Test_Analysis.xlsx`).
4. `android-e2e.yml` — Mobile TypeScript, `npm audit`, Appium syntax & report generation.
5. `load-test.yml` — k6 100-VU / 1-minute baseline against `dist/server.cjs`.
6. `security-review.yml` — Secret scan, SAST, `npm audit`, RLS & Express audit.
7. `verify-render-deploy.yml` — Node 24 + Docker multi-stage build & `/api/health` / `/api/ready` / `/dashboard` verification.
8. `deploy.yml` — CI + conditional Docker registry push & Cloud Run progressive deployment.
