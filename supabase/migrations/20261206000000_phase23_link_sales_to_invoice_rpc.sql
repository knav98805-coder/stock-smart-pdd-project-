-- Phase 23 (Pending Owner Approval): Atomic RPC to link sales rows to an invoice
-- Preserves Phase 22 read-only client grants on public.sales while fixing invoice_id persistence across reloads.

CREATE OR REPLACE FUNCTION public.link_sales_to_invoice(
  p_invoice_id UUID,
  p_sale_ids UUID[]
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_store_id UUID;
  v_updated_count INTEGER := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF p_invoice_id IS NULL OR p_sale_ids IS NULL OR array_length(p_sale_ids, 1) IS NULL THEN
    RETURN 0;
  END IF;

  SELECT store_id INTO v_store_id
  FROM public.invoices
  WHERE id = p_invoice_id;

  IF v_store_id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.has_store_role(v_store_id, ARRAY['owner', 'manager', 'cashier']) THEN
    RAISE EXCEPTION 'Unauthorized: Insufficient store role to link invoice sales.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.sales
  SET invoice_id = p_invoice_id
  WHERE id = ANY(p_sale_ids)
    AND store_id = v_store_id
    AND invoice_id IS NULL;

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;
  RETURN v_updated_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.link_sales_to_invoice(UUID, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_sales_to_invoice(UUID, UUID[]) TO authenticated;
