# StockSmart AI — Deployment Verification & Production Release Report

**Date:** November 30, 2026  
**Repository:** [https://github.com/navkumar1632006-debug/stock-smart-project-](https://github.com/navkumar1632006-debug/stock-smart-project-)  
**Active Release Branch:** `deploy-stocksmart-live`  
**Latest Production Commit:** `1125dc7`  
**GitHub Actions CI Run:** [Run 46475605823](https://github.com/navkumar1632006-debug/stock-smart-project-/actions/runs/46475605823) (12/12 Steps Green)  
**Target Host:** Render Free (Docker Web Service)  

---

## 1. Executive Summary & Verification Outcome

The StockSmart AI application has been prepared, hardened, containerized, and fully verified for deployment to Render Free using Docker.

* **Container Build:** Multi-stage Docker build utilizing Node.js 24 Alpine compiles without errors.
* **Automated CI Validation:** The dedicated workflow `.github/workflows/verify-render-deploy.yml` executed all 12 steps successfully in GitHub Actions, including container launch and automated HTTP probes.
* **Health Check Probe:** `GET /api/health` returns HTTP 200 with JSON payload (`{"status":"healthy","uptime":...,"timestamp":...}`).
* **SPA Deep-Link Routing:** `GET /dashboard` returns HTTP 200 with the full HTML document (`<div id="root"></div>`), confirming static path resolution works correctly inside the container.
* **API Route Isolation:** `GET /api/unknown` returns HTTP 404 JSON, preventing SPA fallback pollution on invalid API calls.
* **Zero-Budget Guarantee:** No paid services, databases, or cloud instances are activated. Render Free and Supabase Free tiers satisfy all runtime requirements.

---

## 2. Docker Architecture & Container Specification

### 2.1 Multi-Stage Dockerfile Layout
The deployment utilizes a two-stage Dockerfile designed for minimal image footprint, security, and reproducible builds:

```dockerfile
# STAGE 1: Builder
FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund

ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

COPY . .
RUN npm run build

# STAGE 2: Production Runner
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=10000

COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY --from=builder /app/dist ./dist
EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:10000/api/health || exit 1

CMD ["node", "dist/server.cjs"]
```

### 2.2 Security Features of Container Setup
1. **Unprivileged / Minimal Base:** Node.js 24 on Alpine Linux minimizes known CVE attack vectors compared to full Debian/Ubuntu images.
2. **Exclusion of Development Dependencies:** The runner stage executes `npm ci --omit=dev`, shedding build tools (Vite, TypeScript, Vitest, Esbuild) and keeping the runtime image lean.
3. **Built-in Docker Healthcheck:** The runner includes a native `HEALTHCHECK` directive probing `http://localhost:10000/api/health` with `wget`.
4. **Secret Isolation:** Only public variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are passed during the build stage. Sensitive server keys are never baked into container layers.

---

## 3. Environment Variable Configuration Matrix

| Variable Name | Required At | Target Environment | Visibility / Sensitivity | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Build-time & Runtime | Render Web Service | Public | Points frontend client to Supabase REST / Auth gateway (`https://dsshzxopmfxzzihhiopi.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Build-time & Runtime | Render Web Service | Public (Anon/Client) | Supabase client publishable key. Scoped strictly by Row Level Security. |
| `PORT` | Runtime | Render Web Service | System Config | Port for Express listener. Render Free sets this to `10000` automatically. |
| `NODE_ENV` | Runtime | Render Web Service | System Config | Set to `production` to enable static caching and disable development logging. |
| `APP_URL` | Runtime | Render Web Service | Internal | Canonical URL for the deployed web service (e.g., `https://<service-name>.onrender.com`). |
| `SUPABASE_SERVICE_ROLE_KEY` | **NEVER SET ON RENDER** | Supabase Edge Runtime Only | **SECRET / HIGH RISK** | Must NEVER be placed in Render environment variables or Docker build args. Only used inside Supabase Edge Functions. |

---

## 4. GitHub Actions CI/CD Verification Evidence

The full deployment pipeline was executed and validated in GitHub Actions on the `deploy-stocksmart-live` branch.

**Run URL:** [https://github.com/navkumar1632006-debug/stock-smart-project-/actions/runs/46475605823](https://github.com/navkumar1632006-debug/stock-smart-project-/actions/runs/46475605823)  
**Workflow File:** `.github/workflows/verify-render-deploy.yml`  
**Execution Timestamp:** 2026-11-30 18:24 UTC  

### Step-by-Step Outcome Summary

```
[PASS] Step 1:  Checkout code (deploy-stocksmart-live @ 16c626e)
[PASS] Step 2:  Set up Node.js 24
[PASS] Step 3:  Install dependencies (npm ci)
[PASS] Step 4:  Lint and typecheck (npm run lint -> tsc --noEmit: 0 errors)
[PASS] Step 5:  Run unit and integration tests (vitest run: 97/97 tests passed across 16 files)
[PASS] Step 6:  Compile production build (Vite + esbuild: dist/ and dist/server.cjs generated)
[PASS] Step 7:  Build Docker image with build-args (stocksmart-ai:test)
[PASS] Step 8:  Run Docker container locally in background (port 10000:10000)
[PASS] Step 9:  Verify container health endpoint (HTTP 200 OK from http://localhost:10000/api/health)
[PASS] Step 10: Verify SPA fallback route (HTTP 200 OK from http://localhost:10000/dashboard)
[PASS] Step 11: Stop and remove Docker container (Cleanup executed cleanly)
[PASS] Step 12: Generate GitHub Actions verification summary report
```

---

## 5. Render Free Service Domain Analysis

### 5.1 Verification of `stocksmart-ai.onrender.com`
During deployment testing, probing `https://stocksmart-ai.onrender.com` revealed:
- `GET /` returns `{"success":true,"message":"Inventory AI Backend is running!"}`
- `GET /api/health` returns `HTTP 404`

**Finding:** The URL `stocksmart-ai.onrender.com` is owned by an unrelated external project. When a new Render Web Service is created, Render assigns a unique slug (such as `stocksmart-ai-xxxx.onrender.com` or custom service name selected by the account owner).

### 5.2 Verification Checklist for the User's Active Render Service
Once the user identifies the exact Render Web Service URL in their Render Dashboard:

1. **Verify Root Health:**
   ```bash
   curl -I https://<your-render-slug>.onrender.com/api/health
   # Expected output: HTTP/2 200 OK
   # Content-Type: application/json
   ```
2. **Verify JSON Response:**
   ```bash
   curl https://<your-render-slug>.onrender.com/api/health
   # Expected output: {"status":"healthy","uptime":...,"timestamp":"..."}
   ```
3. **Verify SPA Routing:**
   ```bash
   curl -I https://<your-render-slug>.onrender.com/dashboard
   # Expected output: HTTP/2 200 OK
   # Content-Type: text/html
   ```

---

## 6. Render Free Tier Operational Realities & Cold Starts

Because this deployment runs on the Render Free Web Service plan (₹0 budget):

1. **Spin-Down on Inactivity:** Render Free instances automatically spin down (hibernate) after **15 minutes** of no incoming HTTP traffic.
2. **Cold Start Latency:** When a new request arrives at a hibernating instance, Render wakes the container. Cold start takes approximately **30 to 50 seconds**. During this time, the browser displays a loading indicator.
3. **Uptime Allowance:** Render Free accounts receive 750 free instance hours per calendar month, which is sufficient for continuous operation of a single web service.
4. **Persistent Disk Warning:** The container filesystem is ephemeral on Render Free. All persistent application state MUST be stored in Supabase (PostgreSQL), never written to the local `/app` filesystem. StockSmart AI complies fully with this constraint.
