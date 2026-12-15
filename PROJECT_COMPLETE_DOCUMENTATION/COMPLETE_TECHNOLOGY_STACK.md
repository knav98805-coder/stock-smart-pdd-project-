# StockSmart AI — Complete Technology Stack

Every technology listed below was verified directly in `package.json`, `mobile/package.json`, `server.ts`, `vercel.json`, `supabase/`, and `.github/workflows/`.

| Layer | Technology | Version (Verified) | Where Used | Why Selected & What Breaks If Removed |
|---|---|---|---|---|
| **Web UI** | React + React DOM | `19.0.1` | `src/App.tsx`, `src/components/**`, `src/pages/**` | Component-driven UI state; removing breaks the entire web frontend. |
| **Language** | TypeScript | `~5.8.2` (Web), `~6.0.3` (Mobile) | `src/**/*.ts(x)`, `mobile/src/**/*.ts(x)`, `server.ts` | Compile-time type safety (`tsc --noEmit`); removing loses static schema checks. |
| **Build Tool** | Vite + `@vitejs/plugin-react` | `6.2.3` / `5.0.4` | `vite.config.ts`, `npm run build` | Fast HMR dev server and optimized production bundle (`dist/`); removing breaks web builds. |
| **Styling** | Tailwind CSS + `@tailwindcss/vite` | `4.1.14` | `src/index.css`, all web `.tsx` components | Utility-first responsive UI; removing strips layout and styling. |
| **Charts & Icons** | Recharts + Lucide React + Motion | `3.9.1`, `0.546.0`, `12.23.24` | `SalesForecastChart.tsx`, `RetailDashboard.tsx` | Interactive demand charts and UI icons. |
| **Web Barcode** | `html5-qrcode` | `2.3.8` | `src/components/BarcodeScanner.tsx` | Browser camera barcode scanning at POS/inventory. |
| **Backend Server** | Express + Helmet + CORS + Compression + `express-rate-limit` + `xss-clean` | `4.21.2`, `8.2.0`, `2.8.6`, `1.8.1`, `8.5.2`, `0.1.4` | `server.ts` (`dist/server.cjs` via `esbuild 0.25.0`) | Serves `dist/` SPA, `/api/health`, `/api/ready`, and security middleware. |
| **Mobile App** | Expo + React Native + React Navigation | Expo `~57.0.33`, RN `0.86.3`, React `19.2.3` | `mobile/App.tsx`, `mobile/src/screens/**` | Cross-platform Android client with native `expo-camera` and `@react-native-async-storage/async-storage`. |
| **BaaS & DB** | Supabase (`@supabase/supabase-js`) + PostgreSQL | `2.48.1` (Web), `2.112.4` (Mobile) | `src/lib/supabase/client.ts`, `mobile/src/lib/supabase.ts`, `supabase/migrations/*.sql` | Auth, PostgreSQL DB, RLS, RPCs, Realtime, and Deno Edge Functions. |
| **AI Runtime** | Supabase Edge Functions (Deno) + Hugging Face Router | Deno runtime | `supabase/functions/ai-assistant/index.ts` | Server-side LLM inference (`Llama-3.1-8B-Instruct` / `Mistral-7B-Instruct-v0.3`) with DB quota check. *(Note: `@google/genai ^2.4.0` is listed in `package.json`, but AI runtime calls Hugging Face via `ai-assistant`.)* |
| **Hosting / CI** | Vercel + Docker + GitHub Actions | `vercel.json`, `Dockerfile` (Node 24 Alpine) | `.github/workflows/*.yml` | Automated builds, E2E testing (Selenium + Appium), k6 load testing, and deployment. |
| **Testing** | Vitest, Playwright, Selenium WebDriver, Appium 2 + WDIO, k6, ExcelJS | Vitest `4.1.10`, Selenium `4.29.0`, Appium `2.16.2` | `src/**/__tests__/`, `testing/**` | Unit, integration, E2E, load, security, and Excel/HTML reporting. |

---

## 4-Level Breakdown of Core Technologies

### React 19 & Vite 6 (Web Frontend)
- **Level 1 (Beginner):** React builds the web screen out of reusable building blocks (like a POS cart or KPI card), and Vite is the fast engine that packages those blocks for browsers.
- **Level 2 (Technical):** React 19 renders the virtual DOM; Vite 6 bundles ES modules into `dist/index.html` and `dist/assets/*` via Rollup.
- **Level 3 (Actual Code):** `vite.config.ts` configures `plugins: [react(), tailwindcss()]` and Vitest (`environment: 'happy-dom'`); `src/main.tsx` mounts `src/App.tsx`.
- **Level 4 (Viva Answer):** *"We use React 19 with TypeScript and Vite 6 for fast development HMR and optimized code-split production bundles served by Express or Vercel."*

### Supabase & PostgreSQL (Backend & Database)
- **Level 1 (Beginner):** Supabase is our cloud backend-in-a-box: it handles user logins, stores all tables in PostgreSQL, and runs secure server functions.
- **Level 2 (Technical):** Supabase provides GoTrue (JWT auth), PostgREST (auto-generated REST API over PostgreSQL), Realtime WebSockets, and Deno Edge Functions, all governed by PostgreSQL Row Level Security (RLS).
- **Level 3 (Actual Code):** `src/lib/supabase/client.ts` initializes `createClient<Database>(supabaseUrl, supabaseAnonKey)` with `persistSession: true` and `autoRefreshToken: true`.
- **Level 4 (Viva Answer):** *"Supabase gives us a managed PostgreSQL database with built-in JWT authentication and Row Level Security, so every query from both Web and Android is isolated to the user's authorized store."*

### Express (`server.ts`) & Vercel (`vercel.json`)
- **Level 1 (Beginner):** Express is our lightweight Node.js web server that hands out the built website files and answers `/api/health` and `/api/ready` checks.
- **Level 2 (Technical):** Compiled to `dist/server.cjs` via `esbuild`, `createApp()` attaches `helmet`, `cors`, `compression`, `express-rate-limit` (200 req/15m on `/api/`), API 404 isolation, and SPA fallback (`index.html`).
- **Level 3 (Actual Code):** `server.ts` exports `resolveDistPath()`, `createApp()`, and `setupStaticOrVite()`. In Vercel deployments, `vercel.json` routes `/api/health` and `/api/ready` to `api/*.ts` and all other paths to `/index.html`.
- **Level 4 (Viva Answer):** *"Express serves our compiled Vite SPA and health/readiness probes in containerized Node 24 environments, while Vercel hosts the production static bundle and serverless API routes."*
