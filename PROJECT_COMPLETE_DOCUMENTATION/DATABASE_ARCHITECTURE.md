# StockSmart AI — Database Architecture

## 1. Verified PostgreSQL Tables (`supabase/migrations/`)
A direct audit of `supabase/migrations/*.sql` verified **18 `CREATE TABLE` definitions** across the migration history (plus aligned runtime tables `inventory_batches`, `inventory_movements`, and `sale_items` referenced in Phase 22 `20261116010000_phase22_harden_rls_and_stored_procedures.sql`).

| # | Table Name | Migration File | Purpose | Key Constraints / RLS |
|---|---|---|---|---|
| 1 | `stores` | `20260801000000_baseline_schema.sql` | Multi-tenant store root | PK `id`, FK `owner_id -> auth.users`, RLS by `owner_id` |
| 2 | `products` | `20260801000000_baseline_schema.sql` | Product catalog & stock | PK `id`, `sku UNIQUE`, `stock_level >= 0`, FK `store_id` |
| 3 | `sales` | `20260801000000_baseline_schema.sql` | Sales ledger | PK `id`, `quantity > 0`, `total_price >= 0`, `idempotency_key UNIQUE`, FK `invoice_id` |
| 4 | `batches` | `20260801000000_baseline_schema.sql` | Expiry batch tracking | PK `id`, `initial_quantity >= 0`, `expiry_date DATE` |
| 5 | `forecasts` | `20260801000000_baseline_schema.sql` | Cached demand forecasts | PK `id`, FK `store_id`, `product_id` |
| 6 | `suppliers` | `20260801000000_baseline_schema.sql` | Supplier directory | PK `id`, `reliability_score DEFAULT 100`, FK `store_id` |
| 7 | `invoices` | `20260816000000_invoices.sql` | GST invoices | PK `id`, `UNIQUE(store_id, invoice_number)`, RLS enabled |
| 8 | `notifications` | `20260820000000_final_migration.sql` | User/store alerts | PK `id`, FK `user_id`, `store_id`, `read_at` |
| 9 | `stock_movements` | `20260820000000_final_migration.sql` | Immutable stock audit log | PK `id`, `idempotency_key UNIQUE`, FK `store_id`, `product_id` |
| 10 | `store_staff` | `20260831000000_phase17_rbac.sql` | RBAC staff assignments | PK `id`, `role IN ('manager','cashier','inventory_clerk')`, `UNIQUE(store_id, user_id)` |
| 11 | `khata_customers` | `20260928000000_phase18_khata_loyalty.sql` | Credit ledger customers | PK `id`, `balance DECIMAL(12,2)`, FK `store_id` |
| 12 | `khata_transactions` | `20260928000000_phase18_khata_loyalty.sql` | Khata credit/debit log | PK `id`, `type IN ('credit','debit')`, FK `khata_customer_id` |
| 13 | `loyalty_customers` | `20260928000000_phase18_khata_loyalty.sql` | Loyalty member points | PK `id`, `points_balance INTEGER`, FK `store_id` |
| 14 | `loyalty_transactions` | `20260928000000_phase18_khata_loyalty.sql` | Loyalty earn/redeem log | PK `id`, `type IN ('earn','redeem')`, FK `loyalty_customer_id` |
| 15 | `purchase_orders` | `20260929000000_phase20_procurement.sql` | Supplier procurement POs | PK `id`, `status IN ('draft','submitted','approved','partially_received','received','cancelled')` |
| 16 | `purchase_order_items` | `20260929000000_phase20_procurement.sql` | PO line items | PK `id`, `quantity_ordered > 0`, `quantity_received <= quantity_ordered` |
| 17 | `stock_adjustments` | `20261116010000_phase22_harden_rls_and_stored_procedures.sql` | Idempotent stock adjustments | PK `id`, `action IN ('add','deduct')`, `idempotency_key UNIQUE` |
| 18 | `store_api_quotas` | `20261116020000_phase23_ai_rate_limiting.sql` | Daily AI quota tracking | PK `id`, `UNIQUE(store_id, request_date)`, SELECT-only RLS |

---

## 2. Entity–Relationship Diagram

```mermaid
erDiagram
  stores ||--o{ products : owns
  stores ||--o{ store_staff : employs
  stores ||--o{ sales : records
  stores ||--o{ invoices : issues
  stores ||--o{ suppliers : contracts
  stores ||--o{ purchase_orders : places
  stores ||--o{ khata_customers : maintains
  stores ||--o{ loyalty_customers : enrolls
  stores ||--o{ store_api_quotas : tracks
  products ||--o{ batches : has_batches
  products ||--o{ sales : sold_in
  products ||--o{ forecasts : forecasted_by
  products ||--o{ stock_movements : audited_by
  products ||--o{ stock_adjustments : adjusted_by
  invoices ||--o{ sales : groups
  suppliers ||--o{ purchase_orders : fulfills
  purchase_orders ||--o{ purchase_order_items : contains
  products ||--o{ purchase_order_items : ordered_as
  khata_customers ||--o{ khata_transactions : logs
  loyalty_customers ||--o{ loyalty_transactions : logs
```

---

## 3. Defense-in-Depth Database Security (4-Level Explanation)
- **Level 1 (Beginner):** Every store's data is locked in its own digital vault, and cashiers cannot edit product stock or customer balances directly—only approved server procedures can update them.
- **Level 2 (Technical):** PostgreSQL enforces three layers: (1) RLS policies scoped by `owner_id = auth.uid()` or `has_store_role(store_id, allowed_roles)`, (2) column-level `REVOKE INSERT/UPDATE` on financial/balance/stock columns, and (3) `SECURITY INVOKER` trigger guards (`guard_direct_*` fixed in `20261119000000_fix_trigger_guard_record_types.sql`) plus `SECURITY DEFINER` RPCs (`process_sale`, `process_stock_adjustment`, `process_khata_transaction`, `process_loyalty_transaction`, `send_purchase_order`, `receive_purchase_order`).
- **Level 3 (Actual Code):** `supabase/migrations/20261116010000_phase22_harden_rls_and_stored_procedures.sql` and `20261116020000_phase23_ai_rate_limiting.sql` enforce `search_path = ''` on `SECURITY DEFINER` functions and `FOR UPDATE` row locks.
- **Level 4 (Viva Answer):** *"We use multi-layered PostgreSQL security: RLS isolates tenants, column privilege revocation and trigger guards block direct client tampering on stock and Khata balances, and all mutations run atomically inside `SECURITY DEFINER` stored procedures."*
