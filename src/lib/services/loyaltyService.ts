import { supabase } from '../supabase/client';
import { storeService } from './storeService';
import { Database } from '../database.types';

type LoyaltyCustomer = Database['public']['Tables']['loyalty_customers']['Row'];

export const loyaltyService = {
  async getCustomers(): Promise<LoyaltyCustomer[]> {
    const storeId = await storeService.getCurrentStoreId();
    const { data, error } = await supabase
      .from('loyalty_customers')
      .select('*')
      .eq('store_id', storeId)
      .order('updated_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async addCustomer(name: string, phone: string, initialPoints: number = 0): Promise<LoyaltyCustomer> {
    const storeId = await storeService.getCurrentStoreId();
    // Phase 22 enforces column-level INSERT grants (omitting points_balance; DB defaults to 0)
    const { data, error } = await supabase
      .from('loyalty_customers')
      .insert({ store_id: storeId, name, phone })
      .select()
      .single();

    if (error) throw error;

    if (initialPoints > 0 && data) {
      await this.addTransaction(data.id, 'earn', initialPoints, 'Initial Points');
    }
    return data;
  },

  async addTransaction(customerId: string, type: 'earn' | 'redeem', points: number, reference: string = ''): Promise<void> {
    const storeId = await storeService.getCurrentStoreId();
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `loyalty-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    const { error } = await supabase.rpc('process_loyalty_transaction', {
      p_store_id: storeId,
      p_customer_id: customerId,
      p_type: type,
      p_points: points,
      p_reference: reference,
      p_idempotency_key: idempotencyKey
    });

    if (error) throw error;
  }
};
