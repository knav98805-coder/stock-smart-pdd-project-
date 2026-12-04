import { supabase } from '../supabase';
import { storeApi } from './storeApi';
import { Product, InventoryBatch } from '../../types/retail';

export const inventoryApi = {
  async getProducts(): Promise<Product[]> {
    const storeId = await storeApi.getCurrentStoreId();
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('store_id', storeId)
      .order('name');

    if (error) throw error;
    return (data || []).map(p => ({
      id: p.id,
      name: p.name,
      category: p.category || 'Grocery',
      sku: p.sku,
      price: p.price,
      cost: p.cost,
      stockLevel: p.stock_level,
      reorderPoint: p.reorder_point,
      isFreshProduct: p.is_fresh_product || false
    }));
  },

  async getBatches(): Promise<InventoryBatch[]> {
    const storeId = await storeApi.getCurrentStoreId();
    let { data, error } = await supabase
      .from('inventory_batches')
      .select('*, products!inner(name, price, store_id)')
      .eq('products.store_id', storeId)
      .order('expiry_date', { ascending: true });

    if (error) {
      const fallback = await supabase
        .from('batches')
        .select('*, products(name, price)')
        .eq('store_id', storeId)
        .order('expiry_date', { ascending: true });
      data = fallback.data;
      error = fallback.error;
    }

    if (error) throw error;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    return (data || []).map((b: any) => {
      const origPrice = Number(b.products?.price || 0);
      let daysUntilExpiry = 999;
      if (b.expiry_date) {
        const rawExp = String(b.expiry_date).trim();
        const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawExp);
        const expDate = dateOnly
          ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
          : new Date(rawExp);
        if (!isNaN(expDate.getTime())) {
          expDate.setHours(0, 0, 0, 0);
          daysUntilExpiry = Math.round((expDate.getTime() - todayStart.getTime()) / (1000 * 3600 * 24));
        }
      }
      let discountRate = 0;
      if (daysUntilExpiry >= 0 && daysUntilExpiry <= 1) discountRate = 0.5;
      else if (daysUntilExpiry > 1 && daysUntilExpiry <= 3) discountRate = 0.25;
      else if (daysUntilExpiry > 3 && daysUntilExpiry <= 5) discountRate = 0.1;

      const currentQty = Number(b.quantity ?? b.current_quantity ?? 0);
      const initialQty = Number(b.initial_quantity ?? currentQty);

      return {
        id: b.id,
        productId: b.product_id,
        productName: b.products?.name || 'Unknown',
        batchNumber: b.batch_number || 'DEFAULT',
        expiryDate: b.expiry_date || '',
        initialQuantity: initialQty,
        currentQuantity: currentQty,
        originalPrice: origPrice,
        discountRate,
        discountedPrice: Number((origPrice * (1 - discountRate)).toFixed(2))
      };
    });
  },

  async createProduct(product: Omit<Product, 'id'>): Promise<Product> {
    const storeId = await storeApi.getCurrentStoreId();
    // Phase 22 enforces column-level INSERT grants (omit stock_level; DB defaults to 0)
    const { data, error } = await supabase
      .from('products')
      .insert([{
        store_id: storeId,
        name: product.name,
        category: product.category,
        sku: product.sku,
        price: product.price,
        selling_price: product.price,
        cost: product.cost,
        reorder_point: product.reorderPoint,
        is_fresh_product: product.isFreshProduct || false
      }])
      .select()
      .single();

    if (error || !data) throw error || new Error("Failed to create product");

    let finalStockLevel = data.stock_level ?? 0;
    if (product.stockLevel && product.stockLevel > 0) {
      const idempotencyKey = `mob-init-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const { error: adjErr } = await supabase.rpc('process_stock_adjustment', {
        p_store_id: storeId,
        p_product_id: data.id,
        p_action: 'add',
        p_quantity: product.stockLevel,
        p_notes: 'Initial stock on mobile product creation',
        p_idempotency_key: idempotencyKey
      });
      if (adjErr) throw adjErr;
      finalStockLevel = product.stockLevel;
    }

    return {
      id: data.id,
      name: data.name,
      category: data.category,
      sku: data.sku,
      price: data.price,
      cost: data.cost,
      stockLevel: finalStockLevel,
      reorderPoint: data.reorder_point,
      isFreshProduct: data.is_fresh_product
    };
  }
};
