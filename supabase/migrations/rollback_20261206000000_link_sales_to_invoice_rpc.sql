-- Rollback for 20261206000000_phase23_link_sales_to_invoice_rpc.sql
REVOKE EXECUTE ON FUNCTION public.link_sales_to_invoice(UUID, UUID[]) FROM authenticated;
DROP FUNCTION IF EXISTS public.link_sales_to_invoice(UUID, UUID[]);
