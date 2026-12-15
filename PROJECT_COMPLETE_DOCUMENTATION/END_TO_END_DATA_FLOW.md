# StockSmart AI — Complete End-to-End Data Flow Scenarios

Every scenario below traces actual source files from user interaction through React/React Native, Service/API, Supabase, PostgreSQL, and back to the UI.

## Scenario 1: Store Owner / Staff Login
- **Flow:** User submits email/password in `src/pages/Login.tsx` (or `mobile/src/screens/LoginScreen.tsx`) → `authApi.signInWithPassword()` (`src/lib/api/authApi.ts`) → Supabase GoTrue `/auth/v1/token?grant_type=password` → JWT + refresh token stored in `localStorage` / `AsyncStorage` → `useAuth()` / `AuthContext` sets `isAuthenticated = true` → `src/App.tsx` mounts `InventoryProvider` and `RetailDashboard.tsx`.

## Scenario 2: Adding or Adjusting Inventory Stock
- **Flow:** User submits adjustment in `src/components/inventory/InventoryDashboard.tsx` (or `mobile/src/screens/InventoryScreen.tsx`) → `inventoryService.adjustStock()` (`src/lib/services/inventoryService.ts`) generates `idempotency_key` → `supabase.rpc('process_stock_adjustment', ...)` → PostgreSQL `SECURITY DEFINER` RPC validates `has_store_role`, locks `products` row (`FOR UPDATE`), updates `products.stock_level`, inserts `stock_adjustments` & `stock_movements` → returns new stock → `InventoryContext` refreshes UI.

## Scenario 3: Completing a POS Sale with GST & FEFO Batch Deduction
- **Flow:** Cashier scans barcode (`BarcodeScanner.tsx` / `BarcodeScannerModal.tsx`) and clicks checkout in `POSDashboard.tsx` (`POSScreen.tsx`) → `taxService.calculateTaxInclusive()` computes CGST/SGST/IGST → `salesService.processSale()` calls `supabase.rpc('process_sale', ...)` → PostgreSQL locks `products` & `batches`, deducts earliest-expiring batch first (FEFO), inserts `sales` & `stock_movements` → `invoiceService.createInvoice()` + `link_sales_to_invoice` RPC saves GST invoice → `InvoiceModal.tsx` renders receipt.

## Scenario 4: Smart Expiry Detection & Dynamic Discounting
- **Flow:** `ExpiryDashboard.tsx` passes `batches` and `sales` to `discountEngine.evaluateBatch(batch, velocity)` (`src/lib/services/discountEngine.ts`) → classifies `Expired` / `Critical` / `Urgent` / `Warning` / `Healthy` → `DiscountRecommendationModal.tsx` displays recommended markdown (e.g., 40%–60% for `Critical` 0–3 days) → discounted items surface on `/marketplace` (`CustomerMarketplace.tsx`).

## Scenario 5: Demand Forecasting & Reorder Purchase Order
- **Flow:** `DemandForecastDashboard.tsx` (`ForecastsScreen.tsx`) invokes `calculateDynamicEnsembleForecast()` (`src/lib/forecaster.ts`) and `forecastService.generateForecast()` (`src/lib/services/forecastService.ts`) → computes 7d/14d/30d velocities, 5-component weighted forecast, confidence score, and reorder urgency → `SmartReorderPO.tsx` calls `inventoryIntelligenceService.generateReorderPO()` → `procurementService` calls `send_purchase_order` / `receive_purchase_order` RPCs to update `purchase_orders`, `purchase_order_items`, and `products`.

## Scenario 6: Digital Khata Credit ("Udhaar") Transaction
- **Flow:** Storekeeper records credit/payment in `DigitalKhata.tsx` (`DigitalKhataScreen.tsx`) → `khataService.recordTransaction()` (`src/lib/services/khataService.ts`) calls `supabase.rpc('process_khata_transaction', ...)` → PostgreSQL atomically updates `khata_customers.balance` and inserts `khata_transactions` (direct `UPDATE` blocked by column revoke + trigger guard) → UI displays updated customer balance.

## Scenario 7: AI Morning Briefing & Retail Assistant Q&A
- **Flow:** User opens `AIMorningBriefing.tsx` or sends query in `AIRetailAssistant.tsx` → `aiAssistantService` calls `supabase.functions.invoke('ai-assistant', { storeId, task, query })` → Deno Edge Function validates JWT & store access, calls `check_and_increment_ai_quota` (`service_role`), calls `get_store_ai_metrics` → sends verified JSON + prompt to Hugging Face `Llama-3.1-8B-Instruct` (fallback `Mistral-7B`) → returns Markdown explanation (or falls back locally to `aiAssistantService.generateResponse()`).

## Scenario 8: Hyperlocal Customer Marketplace Discovery
- **Flow:** Customer visits `/marketplace` (`src/App.tsx` -> `CustomerMarketplace.tsx` or `MarketplaceScreen.tsx`) → searches/filters discounted near-expiry and fresh products → browses store deals without requiring store-owner authentication.

```mermaid
sequenceDiagram
  actor User as Store Owner / Cashier
  participant UI as POSDashboard.tsx
  participant Svc as salesService.ts
  participant RPC as Postgres process_sale()
  participant DB as products / batches / sales

  User->>UI: Scan SKU & Click Complete Sale
  UI->>Svc: processSale(cartItems, idempotencyKey)
  Svc->>RPC: supabase.rpc('process_sale', params)
  RPC->>DB: SELECT ... FOR UPDATE (Lock product & FEFO batches)
  RPC->>DB: UPDATE stock_level, INSERT sales & stock_movements
  DB-->>RPC: Committed TX
  RPC-->>Svc: { success: true, saleIds }
  Svc-->>UI: Render InvoiceModal + Updated Stock
```
