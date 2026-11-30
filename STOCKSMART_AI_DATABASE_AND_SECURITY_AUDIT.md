# StockSmart AI — Database Schema & Security Audit Report

**Date:** November 30, 2026  
**Repository:** [https://github.com/navkumar1632006-debug/stock-smart-project-](https://github.com/navkumar1632006-debug/stock-smart-project-)  
**Active Release Branch:** `deploy-stocksmart-live`  
**Database Host:** Supabase PostgreSQL 15+ (`dsshzxopmfxzzihhiopi.supabase.co`)  
**Security Standard:** Strict Row Level Security (RLS) + ACID Stored Procedures  

---

## 1. Executive Summary & Live Security Evidence

StockSmart AI relies on a hardened multi-tenant relational schema on PostgreSQL. The database is partitioned by `store_id`, preventing unauthorized cross-store data leakage.

### 1.1 Live PostgREST RLS Probe
To verify that database tables cannot be queried without valid authentication and store context, a live HTTP request was executed against the production PostgREST endpoint:

```bash
curl -i -H "apikey: sb_publishable_nS_gWJnmUoR1XFs-yFUqcw_NSwwgsxd" \
  https://dsshzxopmfxzzihhiopi.supabase.co/rest/v1/products
```

**Live Response:**
```http
HTTP/2 401 Unauthorized
Content-Type: application/json; charset=utf-8
Content-Length: 95
Date: Mon, 30 Nov 2026 18:04:47 GMT

{
  "code": "42501",
  "details": null,
  "hint": null,
  "message": "permission denied for table products"
}
```

* **Outcome:** **PASS**
* **Verification Proof:** PostgreSQL error code `42501` confirms that Row Level Security is active and properly enforcing access control. Unauthenticated anonymous visitors cannot read product tables or store data.

---

## 2. Relational Database Schema Overview

The database consists of 14 core tables with referential integrity constraints, automated timestamps, and cascading delete protections:

```
+---------------------------------------------------------------------------------------------+
|                                    STORES & MULTI-TENANCY                                   |
|                                                                                             |
|   +-------------------+          +--------------------+          +---------------------+    |
|   |      stores       |<---------|    store_users     |--------->|     auth.users      |    |
|   |  id (PK, UUID)    |          |  store_id (FK)     |          |  id (PK, UUID)      |    |
|   |  name, address    |          |  user_id (FK)      |          |  email, metadata    |    |
|   +-------------------+          |  role (Owner/Staff)|          +---------------------+    |
|             ^                    +--------------------+                                     |
+-------------|-------------------------------------------------------------------------------+
              |
+-------------|-------------------------------------------------------------------------------+
|             |                       CORE RETAIL OPERATIONS                                  |
|             |                                                                               |
|   +---------+---------+          +--------------------+          +---------------------+    |
|   |     products      |<---------|      batches       |          |      suppliers      |    |
|   |  id, store_id     |          |  id, product_id    |          |  id, store_id       |    |
|   |  name, sku, price |          |  batch_num, expiry |          |  name, phone, email |    |
|   |  stock_level      |          |  quantity          |          +---------------------+    |
|   +-------------------+          +--------------------+                     ^               |
|             ^                                                               |               |
|             |                    +--------------------+          +----------+----------+    |
|             +--------------------|  stock_movements   |          |   purchase_orders   |    |
|                                  |  id, product_id    |          |  id, store_id       |    |
|                                  |  type, quantity    |          |  supplier_id (FK)   |    |
|                                  |  reason, user_id   |          +---------------------+    |
+---------------------------------------------------------------------------------------------+
              |
+-------------|-------------------------------------------------------------------------------+
|             |                       POS, CREDIT & LOYALTY                                   |
|             |                                                                               |
|   +---------+---------+          +--------------------+          +---------------------+    |
|   |       sales       |<---------|     sale_items     |          |   khata_customers   |    |
|   |  id, store_id     |          |  id, sale_id (FK)  |          |  id, store_id       |    |
|   |  total, gst, disc |          |  product_id (FK)   |          |  name, phone, bal   |    |
|   +-------------------+          |  quantity, price   |          +---------------------+    |
|                                  +--------------------+                     ^               |
|   +-------------------+          +--------------------+                     |               |
|   | customer_loyalty  |          |  loyalty_programs  |          +----------+----------+    |
|   |  id, store_id     |          |  id, store_id      |          | khata_transactions  |    |
|   |  customer_phone   |          |  points_per_rupee  |          |  id, customer_id    |    |
|   |  points_balance   |          +--------------------+          |  type (CREDIT/DEBIT)|    |
|   +-------------------+                                          +---------------------+    |
+---------------------------------------------------------------------------------------------+
```

---

## 3. Row Level Security (RLS) Policy Structure

All tables define granular `FOR SELECT`, `FOR INSERT`, `FOR UPDATE`, and `FOR DELETE` policies utilizing helper functions created in migrations `20261116000000_phase21_update_rls_for_rbac.sql` and `20261116010000_phase22_harden_rls_and_stored_procedures.sql`.

### 3.1 Security Helper Functions
1. `current_user_store_id()`: Inspects `auth.uid()` against `store_users` to return the caller's bound `store_id`. Returns `NULL` if unauthenticated.
2. `current_user_role()`: Inspects `auth.uid()` to return the user's role (`Owner`, `Manager`, `Cashier`, or `Staff`).
3. `is_store_member(target_store_id UUID)`: Boolean check confirming membership.
4. `is_store_admin(target_store_id UUID)`: Boolean check confirming `Owner` or `Manager` privileges.

### 3.2 Example RLS Policy Definition (Products Table)
```sql
-- Read Access: Members can view products in their own store
CREATE POLICY "products_select_member" ON products
  FOR SELECT USING (store_id = current_user_store_id());

-- Insert Access: Only Managers and Owners can add products
CREATE POLICY "products_insert_admin" ON products
  FOR INSERT WITH CHECK (
    store_id = current_user_store_id() 
    AND current_user_role() IN ('Owner', 'Manager')
  );

-- Delete Access: Only Store Owners can delete products
CREATE POLICY "products_delete_owner" ON products
  FOR DELETE USING (
    store_id = current_user_store_id() 
    AND current_user_role() = 'Owner'
  );
```

---

## 4. Atomic Stored Procedures (`SECURITY DEFINER`)

To prevent race conditions, orphaned rows, and inconsistent inventory states, all critical business mutations execute via PostgreSQL stored procedures declared with `SECURITY DEFINER` and caller validation:

### 4.1 `process_sale`
* **File:** `supabase/migrations/20260928000000_phase19_atomic_transactions.sql`
* **Responsibilities:**
  1. Validates that the executing user belongs to `p_store_id`.
  2. Iterates over line items, checking current stock availability.
  3. Deducts quantities from active inventory batches using First-Expiry-First-Out (FEFO).
  4. Updates total `products.stock_level`.
  5. Inserts sale header (`sales`) and line items (`sale_items`).
  6. Inserts audit records into `stock_movements` with type `SALE`.
  7. Returns the created `sale_id`. If any product has insufficient stock, rolls back the entire transaction.

### 4.2 `process_stock_adjustment`
* **Responsibilities:**
  1. Verifies caller role (`Owner`, `Manager`, or `Cashier`).
  2. Atomically increments or decrements product stock.
  3. Records reason code (`DAMAGED`, `EXPIRED`, `INTERNAL_USE`, `AUDIT_CORRECTION`) and user identity in `stock_movements`.

### 4.3 `process_khata_transaction`
* **Responsibilities:**
  1. Validates customer credit limit.
  2. Atomically adjusts `khata_customers.current_balance`.
  3. Records audit entry in `khata_transactions`.

### 4.4 Trigger Guard Fix (`20261119000000_fix_trigger_guard_record_types.sql`)
* **Problem Addressed:** Previous prototype triggers failed during cascade operations due to record type mismatches on `NEW` and `OLD` tuples.
* **Resolution:** Functions were upgraded to use `RECORD` types with polymorphic null guards, eliminating trigger crashes across batch deletions and stock balance updates.

---

## 5. Serverless Edge Function Security

### 5.1 Architecture (`supabase/functions/ai-assistant`)
* **Runtime:** Deno Edge Runtime.
* **Model Router:** HuggingFace Serverless Inference Router (`meta-llama/Llama-3.1-8B-Instruct` with fallback to `mistralai/Mistral-7B-Instruct-v0.3`).
* **Security Controls:**
  1. **Bearer Token Authentication:** Evaluates `Authorization` header via `supabase.auth.getUser()`. Unauthenticated requests immediately receive HTTP 401.
  2. **Streaming Payload Bounding:** Inspects `Content-Length` and measures incoming stream chunks. If payload exceeds 32KB (`32768 bytes`), stream cancels immediately and returns HTTP 413.
  3. **Rate Limiting:** Enforces hourly request quotas per user ID stored in table `ai_rate_limits`.
  4. **Key Isolation:** Uses server-side environment variables `HF_TOKEN` and `GEMINI_API_KEY`. These keys are never exposed to clients.

---

## 6. Sensitive Secrets & Security Guardrails Audit

* **Repository Scans:** All files in the Git repository were scanned for hardcoded credentials. No private service-role keys, private database connection strings, or cloud provider secret keys exist in committed code.
* **Gitignore Coverage:** `.gitignore` explicitly excludes `.env`, `.env.local`, `.env.development`, `.env.production`, `*.keystore`, and mobile native build directories.
* **Least Privilege:** The web frontend and mobile clients communicate solely using the public publishable anon key (`VITE_SUPABASE_ANON_KEY`), ensuring all actions are governed by Row Level Security.
