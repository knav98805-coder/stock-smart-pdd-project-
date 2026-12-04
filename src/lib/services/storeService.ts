import { supabase } from '../supabase/client';

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  location: string | null;
  created_at: string;
}

let _activeStoreId: string | null = null;
let _activeUserId: string | null = null;

export const storeService = {
  async getStores(): Promise<Store[]> {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.user) throw new Error("Authentication required.");
    
    const { data, error } = await supabase
      .from('stores')
      .select('*')
      .eq('owner_id', session.user.id);
      
    if (error) throw error;
    if (data && data.length > 0) return data;

    // Fallback: RLS stores_staff_select permits active staff members to read their assigned store
    const { data: staffStores, error: staffError } = await supabase
      .from('stores')
      .select('*');
    if (staffError) throw staffError;
    return staffStores || [];
  },

  async setActiveStore(storeId: string) {
    const { data: { session } } = await supabase.auth.getSession();
    const stores = await this.getStores();
    const store = stores.find(s => s.id === storeId);
    if (!store) {
      throw new Error("Unauthorized: Store ID is not associated with this account.");
    }
    _activeStoreId = storeId;
    _activeUserId = session?.user?.id || null;
    window.dispatchEvent(new CustomEvent('store-changed', { detail: storeId }));
  },

  async createStore(name: string, location: string): Promise<Store> {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.user) throw new Error("Authentication required.");

    const { data, error } = await supabase
      .from('stores')
      .insert([{ owner_id: session.user.id, name, location }])
      .select()
      .single();
      
    if (error) throw error;
    return data;
  },

  async updateStore(storeId: string, updates: { name?: string; location?: string }): Promise<Store> {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.user) throw new Error("Authentication required.");

    const { data, error } = await supabase
      .from('stores')
      .update(updates)
      .eq('id', storeId)
      .eq('owner_id', session.user.id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Resolves the current authenticated user's store_id from the database.
   * Throws controlled errors if unauthenticated or no store exists.
   */
  async getCurrentStoreId(): Promise<string> {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session?.user) {
      _activeStoreId = null;
      _activeUserId = null;
      throw new Error("Authentication required.");
    }

    if (_activeStoreId && _activeUserId === session.user.id) {
      return _activeStoreId;
    }
    _activeStoreId = null;
    _activeUserId = session.user.id;
    
    // Resolve store by owner_id first
    const { data: store, error: storeError } = await supabase
      .from('stores')
      .select('id')
      .eq('owner_id', session.user.id)
      .limit(1)
      .single();
      
    if (!storeError && store) {
      _activeStoreId = store.id;
      return store.id;
    }

    // Fallback for active staff members via RLS stores_staff_select
    try {
      const { data: staffStore, error: staffStoreError } = await supabase
        .from('stores')
        .select('id')
        .limit(1)
        .single();

      if (!staffStoreError && staffStore) {
        _activeStoreId = staffStore.id;
        return staffStore.id;
      }
    } catch {
      // Ignore fallback error and raise canonical missing-store error below
    }

    throw new Error("No store is associated with this account.");
  }
};
