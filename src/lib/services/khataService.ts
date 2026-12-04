import { supabase } from '../supabase/client';
import { storeService } from './storeService';
import { Database } from '../database.types';

type KhataCustomer = Database['public']['Tables']['khata_customers']['Row'];

export const khataService = {
  async getCustomers(): Promise<KhataCustomer[]> {
    const storeId = await storeService.getCurrentStoreId();
    const { data, error } = await supabase
      .from('khata_customers')
      .select('*')
      .eq('store_id', storeId)
      .order('updated_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async addCustomer(name: string, phone: string, initialBalance: number = 0): Promise<KhataCustomer> {
    const storeId = await storeService.getCurrentStoreId();
    // Phase 22 enforces column-level INSERT grants (omitting balance; DB defaults to 0)
    const { data, error } = await supabase
      .from('khata_customers')
      .insert({ store_id: storeId, name, phone })
      .select()
      .single();

    if (error) throw error;

    if (initialBalance > 0 && data) {
      await this.addTransaction(data.id, 'credit', initialBalance, 'Initial Balance');
    }
    return data;
  },

  async addTransaction(customerId: string, type: 'credit' | 'debit', amount: number, reference: string = ''): Promise<void> {
    const storeId = await storeService.getCurrentStoreId();
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `khata-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    const { error } = await supabase.rpc('process_khata_transaction', {
      p_store_id: storeId,
      p_customer_id: customerId,
      p_type: type,
      p_amount: amount,
      p_reference: reference,
      p_idempotency_key: idempotencyKey
    });

    if (error) throw error;
  }
};
