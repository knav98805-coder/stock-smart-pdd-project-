# StockSmart AI — Ollama & AI Architecture Investigation

## 1. Ollama Investigation Result (Verified)
**Ollama is NOT installed, configured, or integrated anywhere in StockSmart AI.**
- A full-repository search across `src/`, `mobile/src/`, `server.ts`, `supabase/`, `package.json`, and `mobile/package.json` for `ollama`, `11434`, `llama`, and `mistral` confirmed:
  - Zero Ollama client libraries, zero `localhost:11434` endpoints, and zero local Ollama model configurations exist.
  - Instead, `Llama-3.1-8B-Instruct` and `Mistral-7B-Instruct-v0.3` are invoked remotely via **Hugging Face's Serverless Inference Router** inside a **Supabase Deno Edge Function** (`supabase/functions/ai-assistant/index.ts`).

---

## 2. Actual AI Architecture (Hybrid Cloud LLM + Local Deterministic Fallback)

- **Level 1 (Beginner):** When a shopkeeper opens the AI Morning Briefing or asks the AI Retail Assistant a question, the app sends the question to a secure Supabase cloud function. That cloud function checks the shopkeeper's login, reads the real store numbers from the database, and asks a Hugging Face AI model to write a clear summary. If the internet or AI service is down, the app's built-in TypeScript math engine answers instantly without crashing.
- **Level 2 (Technical):** `aiAssistantService` (`src/lib/services/aiAssistantService.ts`) invokes the `ai-assistant` Supabase Edge Function (`supabase.functions.invoke('ai-assistant', ...)`). The Deno Edge Function authenticates the caller JWT, resolves store membership, enforces a 32KB payload cap and a PostgreSQL-backed daily quota (50 requests/store/day via `check_and_increment_ai_quota`), fetches database-verified metrics via `get_store_ai_metrics`, and calls `https://router.huggingface.co/v1/chat/completions`.
- **Level 3 (Actual Implementation Details):**
  - **Edge Function File:** `supabase/functions/ai-assistant/index.ts`
  - **Primary Model:** `meta-llama/Llama-3.1-8B-Instruct` (temperature `0.3`, `max_tokens: 800`)
  - **Fallback Model:** `mistralai/Mistral-7B-Instruct-v0.3`
  - **Endpoints Called:**
    1. `https://router.huggingface.co/v1/chat/completions` (OpenAI-compatible chat format)
    2. `https://router.huggingface.co/hf-inference/models/${model}` (fallback `[INST]` prompt format if primary router returns non-OK)
  - **Calling Components:** `src/components/AIMorningBriefing.tsx` and `src/components/AIRetailAssistant.tsx`.
  - **Local Fallback:** `aiAssistantService.generateResponse()` in `src/lib/services/aiAssistantService.ts`.
- **Level 4 (Viva Answer):** *"We do not run Ollama locally. Instead, StockSmart AI uses a hybrid cloud AI architecture: a Supabase Deno Edge Function authenticates the user's JWT, enforces a 50-request/day PostgreSQL quota, fetches ground-truth metrics from Postgres to prevent LLM hallucinations, and calls Hugging Face's Llama-3.1-8B-Instruct (with Mistral-7B fallback). If the remote LLM is unavailable, the client gracefully falls back to a deterministic TypeScript math and keyword engine."*

---

## 3. Request & Response Flow

```mermaid
sequenceDiagram
  participant UI as AIMorningBriefing / AIRetailAssistant
  participant EF as Supabase Edge Function (ai-assistant)
  participant DB as PostgreSQL (RPCs)
  participant HF as Hugging Face Router

  UI->>EF: POST /functions/v1/ai-assistant (JWT + {storeId, task, query})
  EF->>EF: Validate JWT, 32KB cap, store membership, 500-char query limit
  EF->>DB: RPC check_and_increment_ai_quota(p_store_id) [service_role]
  DB-->>EF: { allowed: true, current_count, limit: 50 }
  EF->>DB: RPC get_store_ai_metrics(p_store_id) [caller JWT]
  DB-->>EF: Verified JSON metrics (stockouts, low-stock, today sales)
  EF->>HF: POST /v1/chat/completions (Llama-3.1-8B-Instruct)
  HF-->>EF: Markdown operational summary
  EF-->>UI: 200 JSON { success: true, explanation, provider }
```

### Privacy, Internet & Hardware Requirements
- **Runs:** Remotely on Supabase Edge Runtime + Hugging Face Inference Router (requires internet; no local GPU required).
- **Data Sent Outside:** Verified store name, aggregated store metrics (`get_store_ai_metrics`), and sanitized user query (max 500 chars) are sent to Hugging Face when Edge Function inference runs. Raw customer PII or secret keys are never sent.
- **If Edge Function / HF Fails:** Returns `fallback: true` (e.g., HTTP `429` / `500` / `502`), and the frontend catches the error and invokes `aiAssistantService.generateResponse()` locally.
