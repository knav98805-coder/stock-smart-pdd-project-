# StockSmart AI — Cloud Computing Explanation

## 1. Cloud Service Model Classification
StockSmart AI demonstrates a **hybrid PaaS + BaaS / DBaaS + Serverless (FaaS)** cloud architecture:
- **PaaS (Platform as a Service) / Edge CDN:** **Vercel** (`vercel.json`, `.vercel/project.json`) builds and serves the Vite React SPA globally over CDN and runs serverless Node.js functions under `api/`.
- **BaaS & DBaaS (Backend / Database as a Service):** **Supabase** provides managed PostgreSQL, GoTrue Auth (Authentication as a Service), PostgREST, and Realtime WebSockets.
- **Serverless / FaaS (Function as a Service):** **Supabase Edge Functions** (`supabase/functions/ai-assistant/index.ts`) execute Deno TypeScript on demand without managing virtual machines.
- **Containerized Cloud Portability:** `Dockerfile` (multi-stage Node 24 Alpine) + `docker-compose.yml` + `.github/workflows/deploy.yml` enable deployment to Cloud Run / Render.
- **Mobile Cloud Build:** **Expo Application Services (EAS)** (`eas.json`) builds Android APKs (`build.preview.android.buildType = "apk"`).

---

## 2. Three-Tier & Client–Server Architecture

```mermaid
flowchart TB
  subgraph Tier1["Presentation Tier (Clients)"]
    Web["Web SPA (React 19 + Vite on Vercel CDN)"]
    Mob["Android App (Expo React Native APK)"]
  end
  subgraph Tier2["Application / API Tier (Serverless & Edge)"]
    VercelAPI["Vercel Serverless / Express (server.ts, api/*)"]
    SupaEdge["Supabase Deno Edge Function (ai-assistant)"]
    PostgREST["Supabase PostgREST & GoTrue Auth"]
  end
  subgraph Tier3["Data & AI Tier"]
    PG[("Managed PostgreSQL + RLS + Stored Procedures")]
    HF["Hugging Face Serverless Inference Router"]
  end
  Web --> VercelAPI
  Web --> PostgREST
  Web --> SupaEdge
  Mob --> PostgREST
  PostgREST --> PG
  SupaEdge --> PG
  SupaEdge --> HF
```

---

## 3. Core Cloud Concepts Demonstrated (4-Level Breakdown)
- **Level 1 (Beginner):** Instead of buying a physical server for every Kirana store, the app runs in the cloud—Vercel delivers the website fast, Supabase stores each shop's data safely in one shared database, and GitHub Actions tests everything automatically.
- **Level 2 (Technical):** Multi-tenant horizontal isolation via PostgreSQL RLS, stateless JWT authentication (`Authorization: Bearer <token>`), environment-variable separation (`VITE_*` / `EXPO_PUBLIC_*` vs server-only `HF_TOKEN` / `SUPABASE_SERVICE_ROLE_KEY`), and CI/CD pipelines across 8 GitHub Actions workflows.
- **Level 3 (Actual Code):** `vercel.json` configures static output `dist/` + security headers + SPA rewrites; `Dockerfile` builds a non-root (`USER node`) Node 24 Alpine image; `supabase/migrations/20261116020000_phase23_ai_rate_limiting.sql` enforces per-store cloud AI quotas (`50/day`).
- **Level 4 (Viva Answer):** *"StockSmart AI combines PaaS (Vercel), DBaaS/Auth-as-a-Service (Supabase PostgreSQL & GoTrue), FaaS (Deno Edge Functions), and containerized Node 24 portability (Docker + GitHub Actions), delivering multi-tenant scalability without managing bare-metal servers."*
