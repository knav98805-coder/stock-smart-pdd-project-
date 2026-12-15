# StockSmart AI — Complete Project Master Guide

This Master Guide connects all 14 investigation phases into a single end-to-end architectural reference for **StockSmart AI**.

## 1. System Map Across All 14 Phases
| Phase | Focus Area | Primary Source / Config Truth | Detailed Document |
|---|---|---|---|
| **1** | Overview, Problem & Modules | Web (`src/`) + Mobile (`mobile/`) hyperlocal retail platform | [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) |
| **2** | Technology Stack | React 19, TS 5.8, Vite 6, Tailwind 4, Express 4.21, Expo 57, Supabase, Docker | [COMPLETE_TECHNOLOGY_STACK.md](./COMPLETE_TECHNOLOGY_STACK.md) |
| **3** | Algorithms & Forecasting | Deterministic 5-component ensemble, 7d/14d/30d velocity, expiry discount, GST, FEFO | [COMPLETE_ALGORITHM_EXPLANATION.md](./COMPLETE_ALGORITHM_EXPLANATION.md) |
| **4** | Ollama & AI Investigation | Ollama **not used**; Edge Function `ai-assistant` -> Hugging Face Router + local fallback | [OLLAMA_AND_AI_ARCHITECTURE.md](./OLLAMA_AND_AI_ARCHITECTURE.md) |
| **5** | Complete APIs | Express `/api/health`, `/api/ready`, PostgREST, 9+ PostgreSQL RPCs, Edge Function | [COMPLETE_API_DOCUMENTATION.md](./COMPLETE_API_DOCUMENTATION.md) |
| **6** | Database Architecture | 18 PostgreSQL tables in `supabase/migrations/`, RLS, triggers, `SECURITY DEFINER` RPCs | [DATABASE_ARCHITECTURE.md](./DATABASE_ARCHITECTURE.md) |
| **7** | Frontend & Mobile | Web `App.tsx` + `RetailDashboard` + 17 Mobile screens (`MainTabNavigator` + `MoreStack`) | [FRONTEND_AND_MOBILE_ARCHITECTURE.md](./FRONTEND_AND_MOBILE_ARCHITECTURE.md) |
| **8** | Cloud Computing | Hybrid PaaS (Vercel) + BaaS/DBaaS (Supabase) + FaaS (Deno Edge) + Docker Node 24 | [CLOUD_COMPUTING_EXPLANATION.md](./CLOUD_COMPUTING_EXPLANATION.md) |
| **9** | Security Audit | Helmet, CORS, rate limiting, JWT, RLS, column revokes, trigger guards, `npm audit` clean | [SECURITY_AUDIT.md](./SECURITY_AUDIT.md) |
| **10** | Deployment & Live URL | `https://project-try-1-main.vercel.app/`, EAS APK, 8 green GitHub Actions workflows | [DEPLOYMENT_AND_LIVE_URL.md](./DEPLOYMENT_AND_LIVE_URL.md) |
| **11** | End-to-End Data Flow | 8 traced user scenarios from UI click to PostgreSQL commit and UI update | [END_TO_END_DATA_FLOW.md](./END_TO_END_DATA_FLOW.md) |
| **12** | Viva Preparation | 100 categorized Q&As covering basics, APIs, algorithms, cloud, security & CI | [PROJECT_VIVA_100_QUESTIONS.md](./PROJECT_VIVA_100_QUESTIONS.md) |
| **13** | Technical Glossary | 20 core terms with beginner, technical, and StockSmart AI code examples | [TECHNICAL_GLOSSARY.md](./TECHNICAL_GLOSSARY.md) |
| **14** | Presentation & Defense | 2m/5m/10m scripts, live demo steps, and hard examiner Q&A | [PROJECT_PRESENTATION_SCRIPT.md](./PROJECT_PRESENTATION_SCRIPT.md) |

---

## 2. How Everything Connects at Runtime
1. **Clients (`src/` & `mobile/`):** Authenticate via Supabase GoTrue (`authApi.ts`), maintain local state (`InventoryContext` / `AuthContext`), and read store-scoped data through PostgREST protected by RLS.
2. **Transactional Integrity (`supabase/migrations/`):** Critical writes—POS sales (`process_sale`), stock adjustments (`process_stock_adjustment`), Khata (`process_khata_transaction`), loyalty (`process_loyalty_transaction`), POs (`send_purchase_order`, `receive_purchase_order`), and invoices (`link_sales_to_invoice`)—run inside atomic `SECURITY DEFINER` PostgreSQL RPCs with `FOR UPDATE` locks and `idempotency_key` deduplication.
3. **Intelligence & AI (`src/lib/` + `supabase/functions/ai-assistant/`):** Client-side deterministic engines (`forecaster.ts`, `forecastService.ts`, `discountEngine.ts`, `taxService.ts`) compute forecasts, expiry markdowns, and GST locally, while `ai-assistant` grounds Hugging Face LLM summaries in server-verified PostgreSQL metrics (`get_store_ai_metrics`) under a 50/day store quota (`check_and_increment_ai_quota`).
4. **Delivery & Quality Assurance (`.github/workflows/` + `testing/`):** Every push to `deploy-stocksmart-live` runs Vitest (122 tests), Web/Mobile `tsc`, Headless Chrome Selenium E2E (18 tests + 8-sheet Excel workbook), Appium suite checks, k6 100-VU load testing, Security Auditing, and Node 24 Docker verification.
