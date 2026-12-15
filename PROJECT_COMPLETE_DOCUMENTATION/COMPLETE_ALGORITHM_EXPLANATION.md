# StockSmart AI — Complete Algorithm Investigation

> **Honest Classification Note:** Every forecasting, discounting, risk, tax, and AI-fallback algorithm verified in StockSmart AI is **deterministic rule-based or statistical heuristic logic** implemented in TypeScript. There are **no trained ML model weights** (no TensorFlow, PyTorch, scikit-learn, or Prophet/XGBoost/LSTM binary inference) in this repository.

---

## Algorithm 1: Dynamic 5-Component Demand Ensemble (`calculateDynamicEnsembleForecast`)
- **Source Location:** `src/lib/forecaster.ts` (lines 7–248)
- **Classification:** Deterministic Rule-Based Heuristic Ensemble (conceptually modeled after Prophet, XGBoost, CatBoost, LightGBM, and LSTM behavior, using closed-form arithmetic multipliers).
- **Purpose & Problem Solved:** Predicts 7-day product demand, computes an explainable confidence score, recommends box-rounded reorder quantities, and generates shopkeeper insights even with sparse Kirana store sales history.
- **Inputs:** `product: Product`, `salesHistory: SaleRecord[]`, `batches: InventoryBatch[]`, `allProducts: Product[]`.
- **Output:** `DemandForecast` (`predictedDemandNext7d`, `confidenceScore`, `reorderQuantity`, `reorderUrgency`, `insight`, `festivalFactor`, plus the 5 component forecasts).

### Mathematical Formulas
1. **Observed Daily Velocity ($v_d$):**
   $$v_d = \begin{cases} \frac{\sum_{s \in S_p} s.\text{quantity}}{30}, & |S_p| > 0 \\ v_{\text{cat}}, & |S_p| = 0 \end{cases}$$
   where category defaults $v_{\text{cat}}$ are Dairy $=8.5$, Bakery $=5.2$, Fruits & Vegetables $=4.5$, Staples $=2.5$, Grocery $=2.0$, Pharmacy $=1.5$, else $1.2$.
2. **Component 1 — Seasonality / Holiday (`prophetForecast`):**
   $$F_1 = \text{round}\!\left(v_d \cdot 7 \cdot \frac{4(1.0) + 3(1.35)}{7} \cdot m_{\text{holiday}}\right)$$
   where $m_{\text{holiday}} \in \{1.25\text{ (Dairy)}, 1.20\text{ (Staples)}, 1.15\text{ (Produce)}, 1.12\text{ (Bakery)}, 1.0\text{ (Other)}\}$.
3. **Component 2 — Price Elasticity (`xgboostForecast`):**
   $$F_2 = \text{round}\!\left(v_d \cdot 7 \cdot (1 + 1.8 \cdot d_{\max}) \cdot c_{\text{cat}}\right)$$
   where $d_{\max}$ is the max active batch `discountRate` and $c_{\text{cat}} \in \{0.92\text{ (Bakery)}, 1.05\text{ (Pharmacy)}, 1.0\}$.
4. **Component 3 — Categorical Momentum (`catboostForecast`):**
   $$F_3 = \text{round}\!\left(v_d \cdot 7 \cdot g_{\text{cat}}\right), \quad g_{\text{cat}} \in \{1.08\text{ (Dairy)}, 1.05\text{ (Staples)}, 1.04\}$$
5. **Component 4 — Stock Threshold Pressure (`lightgbmForecast`):**
   $$F_4 = \text{round}\!\left(v_d \cdot 7 \cdot w_{\text{stock}}\right)$$
   where $w_{\text{stock}} = 1.15$ if `stockLevel <= reorderPoint`, $1.08$ if `stockLevel > 3 * reorderPoint`, else $1.0$.
6. **Component 5 — 7-Day Sequential Momentum (`lstmForecast`):**
   $$a = \min\!\left(\max\!\left(\frac{v_{7d}}{v_d}, 0.7\right), 1.4\right), \quad F_5 = \text{round}(v_d \cdot 7 \cdot a)$$
7. **Weighted Ensemble Fusion:**
   $$\hat{D}_{7d} = \max\!\left(1, \text{round}(0.25 F_1 + 0.25 F_2 + 0.15 F_3 + 0.15 F_4 + 0.20 F_5)\right)$$
8. **Confidence Score ($\in [65, 99]$):**
   $$\text{Confidence} = \text{clamp}\!\left(\text{round}\!\left(\min(60, 4n + 30) + 40 - \min(25, 15 \cdot \text{CV}) - \min(15, 10 \cdot \frac{\sigma_F}{\bar{F}})\right), 65, 99\right)$$

### Sample Calculation (Amul Milk 1L — Dairy)
Suppose `stockLevel = 12`, `reorderPoint = 20`, 30-day sales $= 240$ units ($v_d = 8.0$/day), last 7d $= 70$ units ($v_{7d} = 10.0$/day), active batch discount $d_{\max} = 0.20$:
- $F_1 = \text{round}(8 \times 7 \times 1.15 \times 1.25) = 81$
- $F_2 = \text{round}(8 \times 7 \times (1 + 1.8 \times 0.20) \times 1.0) = 76$
- $F_3 = \text{round}(8 \times 7 \times 1.08) = 60$
- $F_4 = \text{round}(8 \times 7 \times 1.15) = 64$ (below reorder point)
- $F_5 = \text{round}(8 \times 7 \times \min(1.4, 10/8)) = 70$
- $\hat{D}_{7d} = \text{round}(0.25(81) + 0.25(76) + 0.15(60) + 0.15(64) + 0.20(70)) = \text{round}(71.85) = 72$ units.
- Since `stockLevel (12) <= reorderPoint (20)`, `reorderUrgency = 'Critical'` and `reorderQuantity = round(max(60, 72 - 12) / 5) * 5 = 60` units.

- **Complexity:** $O(|S| + |B|)$ time per product, $O(|S|)$ space.
- **Advantages:** Works offline with zero GPU, completely explainable, handles cold-start products via category priors.
- **Limitations:** Multipliers (weekend $+35\%$, festival $+25\%$, elasticity $1.8$) are static constants, not learned from store-specific regression.

---

## Algorithm 2: Rolling Window Velocity & Trend Classifier (`forecastService.generateForecast`)
- **Source Location:** `src/lib/services/forecastService.ts` (lines 43–237)
- **Classification:** Statistical Rolling-Window Aggregation + Rule-Based Classification.
- **Execution:**
  1. Computes $v_{7d} = \text{units}_{7d}/7$, $v_{14d} = \text{units}_{14d}/14$, $v_{30d} = \text{units}_{30d}/30$.
  2. Classifies `demandTrend`: `INSUFFICIENT_DATA` if $\text{units}_{30d} < 5$ or $\text{observationDays} < 10$; else compares $v_{7d}/v_{30d}$ against thresholds `>1.5` (`RAPIDLY_INCREASING`), `>1.1` (`INCREASING`), `<0.5` (`RAPIDLY_DECREASING`), `<0.9` (`DECREASING`), else `STABLE`.
  3. Computes `estimatedDaysRemaining = stockLevel / effectiveVelocity` (where `effectiveVelocity = velocity7d > 0 ? velocity7d : velocity30d`).
  4. Assigns `coverageStatus` (`CRITICAL <= 3d`, `LOW <= 7d`, `OVERSTOCK >= 30d`, `HEALTHY`), `reorderStatus`, and box-rounded `recommendedReorderQuantity`.
- **Complexity:** $O(|S| + |B|)$ per product.

---

## Algorithm 3: Smart Expiry & Dynamic Discount Engine (`discountEngine.evaluateBatch`)
- **Source Location:** `src/lib/services/discountEngine.ts` (lines 36–124)
- **Classification:** Deterministic Rule-Based Tiered Pricing.
- **Formula:**
  $$\text{daysUntilExpiry} = \left\lceil \frac{t_{\text{expiry}} - t_{\text{today}}}{86{,}400{,}000} \right\rceil$$
  - `< 0` days → `Expired` (100% loss, do not sell).
  - `0–3` days → `Critical`: $\min(0.60, 0.40 + 0.05 \cdot \frac{\text{qty}}{\max(0.1, v_d)})$ if `weeksToClear > 0.5`, else `0.40`.
  - `4–7` days → `Urgent`: `0.35` if `weeksToClear > 1`, else `0.25`.
  - `8–30` days → `Warning`: `0.10`.
  - `> 30` days → `Healthy`: `0.00`.
- **Sample Calculation:** 20 units expiring in 2 days with $v_d = 5$/day: `weeksToClear = 20 / 5 = 4 > 0.5`, so discount $= \min(0.60, 0.40 + 4 \times 0.05) = 0.60$ (60% clearance).
- **Complexity:** $O(1)$ time and $O(1)$ space per batch.

---

## Algorithm 4: Inventory Risk & Automated Purchase Order Generator (`inventoryIntelligenceService`)
- **Source Location:** `src/lib/services/inventoryIntelligenceService.ts` (lines 29–155)
- **Classification:** Deterministic Rule-Based Risk Ranking & Reorder Aggregation.
- **Steps:** Computes `avgDailySales = totalQty / clamp(diffDays, 7, 30)`, evaluates `daysRemaining = stockLevel / avgDailySales` plus 7-day batch expiry flags, sorts top 6 non-low risks (`Critical > High > Medium`), and generates a supplier-grouped `ReorderPO` with GST for all items with `stockLevel <= reorderPoint`.

---

## Algorithm 5: Indian GST Inclusive Tax Decomposition (`taxService.calculateTaxInclusive`)
- **Source Location:** `src/lib/services/taxService.ts` (lines 16–67)
- **Classification:** Deterministic Financial Arithmetic.
- **Category GST Slabs:** Staples/Grocery/Produce $= 5\%$, Dairy/Bakery $= 12\%$, Electronics/Home/Default $= 18\%$.
- **Formulas:**
  $$\text{taxableValue} = \text{round}_2\!\left(\frac{\text{inclusiveTotal}}{1 + \frac{\text{gstRate}}{100}}\right), \quad \text{gstAmount} = \text{round}_2(\text{inclusiveTotal} - \text{taxableValue})$$
  If intra-state: $\text{cgst} = \text{round}_2(\text{gstAmount}/2)$ and $\text{sgst} = \text{round}_2(\text{gstAmount} - \text{cgst})$ (prevents penny-drop rounding drift). If inter-state: $\text{igst} = \text{gstAmount}$.
- **Complexity:** $O(1)$.

---

## Algorithm 6: FEFO Batch Deduction & Atomic Sale (`process_sale` RPC)
- **Source Location:** `supabase/migrations/20261116010000_phase22_harden_rls_and_stored_procedures.sql`
- **Classification:** Transactional Database Algorithm (First-Expired, First-Out / FEFO).
- **Purpose:** Locks product and batch rows (`FOR UPDATE`), deducts stock starting from the earliest-expiring active batch, prevents negative inventory, enforces idempotency via `idempotency_key`, and records `sales` + `stock_movements` atomically.

---

## Algorithm 7: Local AI Assistant Keyword & Metric Engine (`aiAssistantService.generateResponse`)
- **Source Location:** `src/lib/services/aiAssistantService.ts` (lines 18–215)
- **Classification:** Deterministic Keyword Intent Router (Fallback when Hugging Face Edge Function is unreachable or rate-limited).
- **Intents Handled:** `low stock`, `out of stock`, `reorder`/`restock`, `fast`/`top`/`best`, `slow`, `expir`, `sales`, plus general store health summary.
