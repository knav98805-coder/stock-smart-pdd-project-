import { supabase } from '../supabase/client';
import { Product, InventoryBatch } from '../../types/retail';
import { storeService } from './storeService';

// Map database row to frontend Product type
const mapProduct = (row: any): Product => ({
  id: row.id,
  name: row.name,
  category: row.category,
  sku: row.sku,
  price: row.price,
  cost: row.cost,
  stockLevel: row.stock_level,
  reorderPoint: row.reorder_point,
  isFreshProduct: row.is_fresh_product || false
});

export const inventoryService = {
  async getProducts(): Promise<Product[]> {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('name');
      
    if (error) {
      console.error('Error fetching products:', error);
      throw new Error('Failed to load inventory.');
    }
    
    return (data || []).map(mapProduct);
  },

  async getAuditLogs(): Promise<any[]> {
    const { data, error } = await supabase
      .from('stock_movements')
      .select('*, products(name)')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Error fetching audit logs:', error);
      return [];
    }
    
    return data || [];
  },

  async adjustStock(productId: string, action: 'add' | 'deduct', quantity: number, notes: string = 'Manual stock adjustment'): Promise<void> {
    const storeId = await storeService.getCurrentStoreId();

    const { data, error } = await supabase.rpc('process_stock_adjustment', {
      p_store_id: storeId,
      p_product_id: productId,
      p_action: action,
      p_quantity: quantity,
      p_notes: notes,
      p_idempotency_key: crypto.randomUUID()
    });

    if (error) {
      console.error('Failed to update stock:', error);
      throw new Error(`Failed to update stock. Error: ${error.message}`);
    }

    if (data && typeof data === 'object' && 'success' in data && data.success === false) {
      throw new Error((data as any).error || 'Adjustment failed');
    }
  },

  async addProduct(productPayload: Partial<Product>): Promise<void> {
    const storeId = await storeService.getCurrentStoreId();

    const { data: insertedProduct, error } = await supabase
      .from('products')
      .insert([{
        store_id: storeId,
        name: productPayload.name,
        category: productPayload.category,
        sku: productPayload.sku,
        price: productPayload.price,
        selling_price: (productPayload as any).sellingPrice ?? productPayload.price ?? 0,
        cost: productPayload.cost,
        reorder_point: productPayload.reorderPoint,
        is_fresh_product: productPayload.category === 'Dairy' || productPayload.category === 'Bakery'
      }])
      .select('id')
      .single();

    if (error) {
      console.error('Failed to add product:', error);
      throw new Error(`Failed to add product. Error: ${error.message}`);
    }

    if (productPayload.stockLevel && productPayload.stockLevel > 0 && insertedProduct) {
      await this.adjustStock(
        insertedProduct.id,
        'add',
        Number(productPayload.stockLevel),
        'Initial stock on product creation'
      );
    }
  },

  async updateProduct(id: string, updates: Partial<Product>): Promise<void> {
    const storeId = await storeService.getCurrentStoreId();

    const dbUpdates: any = {};
    if (updates.name !== undefined) dbUpdates.name = updates.name;
    if (updates.category !== undefined) dbUpdates.category = updates.category;
    if (updates.sku !== undefined) dbUpdates.sku = updates.sku;
    if (updates.price !== undefined) {
      dbUpdates.price = updates.price;
      dbUpdates.selling_price = (updates as any).sellingPrice ?? updates.price;
    }
    if (updates.cost !== undefined) dbUpdates.cost = updates.cost;
    if (updates.reorderPoint !== undefined) dbUpdates.reorder_point = updates.reorderPoint;
    
    // Also update fresh flag based on category if provided
    if (updates.category !== undefined) {
      dbUpdates.is_fresh_product = updates.category === 'Dairy' || updates.category === 'Bakery';
    }

    // Fetch old stock first if we are changing it
    let oldStock = 0;
    if (updates.stockLevel !== undefined) {
      const { data: p } = await supabase.from('products').select('stock_level').eq('id', id).single();
      if (p) oldStock = p.stock_level;
    }

    if (Object.keys(dbUpdates).length > 0) {
      const { error } = await supabase
        .from('products')
        .update(dbUpdates)
        .eq('id', id)
        .eq('store_id', storeId);

      if (error) {
        console.error('Failed to update product:', error);
        throw new Error(`Failed to update product. Error: ${error.message}`);
      }
    }

    if (updates.stockLevel !== undefined && updates.stockLevel !== oldStock) {
      const qtyChanged = updates.stockLevel - oldStock;
      await this.adjustStock(
        id,
        qtyChanged > 0 ? 'add' : 'deduct',
        Math.abs(qtyChanged),
        'Product edit adjustment'
      );
    }
  },

  async deleteProduct(id: string): Promise<void> {
    const storeId = await storeService.getCurrentStoreId();

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)
      .eq('store_id', storeId);

    if (error) {
      console.error('Failed to delete product:', error);
      throw new Error(`Failed to delete product. Error: ${error.message}`);
    }
  },

  async getBatches(): Promise<InventoryBatch[]> {
    let { data, error } = await supabase
      .from('inventory_batches')
      .select('*, products(name, price)')
      .order('expiry_date', { ascending: true });

    if (error) {
      const fallback = await supabase
        .from('batches')
        .select('*, products(name, price)')
        .order('expiry_date', { ascending: true });
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      console.error('Error fetching batches:', error);
      throw new Error('Failed to load inventory batches.');
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    return (data || []).map((row: any) => {
      let diffDays = 999;
      if (row.expiry_date) {
        const rawExp = String(row.expiry_date).trim();
        const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawExp);
        const expDate = dateOnly
          ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
          : new Date(rawExp);
        if (!isNaN(expDate.getTime())) {
          expDate.setHours(0, 0, 0, 0);
          diffDays = Math.round((expDate.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));
        }
      }

      let discountRate = 0;
      if (diffDays >= 0 && diffDays <= 1) discountRate = 0.50;
      else if (diffDays > 1 && diffDays <= 3) discountRate = 0.25;
      else if (diffDays > 3 && diffDays <= 5) discountRate = 0.10;

      const currentQuantity = Number(row.quantity ?? row.current_quantity ?? 0);
      const initialQuantity = Number(row.initial_quantity ?? currentQuantity);
      const originalPrice = Number(row.products?.price || 0);
      const discountedPrice = Number((originalPrice * (1 - discountRate)).toFixed(2));

      return {
        id: row.id,
        productId: row.product_id,
        productName: row.products?.name || 'Unknown',
        batchNumber: row.batch_number || 'DEFAULT',
        expiryDate: row.expiry_date || '',
        initialQuantity,
        currentQuantity,
        originalPrice,
        discountRate,
        discountedPrice
      };
    });
  },

  async addBatch(productId: string, batchNumber: string, quantity: number, expiryDate: string): Promise<void> {
    await this.adjustStock(
      productId,
      'add',
      quantity,
      `Batch ${batchNumber} added (Expiry: ${expiryDate})`
    );
  },

  async markBatchExpired(batchId: string, productId: string, currentQty: number): Promise<void> {
    const storeId = await storeService.getCurrentStoreId();

    const { data, error } = await supabase.rpc('process_stock_adjustment', {
      p_store_id: storeId,
      p_product_id: productId,
      p_action: 'deduct',
      p_quantity: currentQty,
      p_notes: `Batch ${batchId} marked as expired`,
      p_idempotency_key: crypto.randomUUID(),
      p_batch_id: batchId
    });

    if (error) {
      console.error('Failed to deduct expired stock:', error);
      throw new Error(`Failed to deduct stock. Error: ${error.message}`);
    }

    if (data && typeof data === 'object' && 'success' in data && data.success === false) {
      throw new Error((data as any).error || 'Adjustment failed');
    }
  }
};
