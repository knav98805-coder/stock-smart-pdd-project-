import { describe, it, expect, vi, beforeEach } from 'vitest';
import { inventoryService } from '../inventoryService';
import { khataService } from '../khataService';
import { loyaltyService } from '../loyaltyService';
import { supabase } from '../../supabase/client';
import { storeService } from '../storeService';

vi.mock('../../supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
    },
  },
}));

vi.mock('../storeService', () => ({
  storeService: {
    getCurrentStoreId: vi.fn().mockResolvedValue('store-1'),
  },
}));

describe('Phase 22 Database Alignment & Security Guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (storeService.getCurrentStoreId as any).mockResolvedValue('store-1');
  });

  it('inventoryService.addProduct omits stock_level on direct INSERT and delegates initial stock to process_stock_adjustment RPC', async () => {
    const insertedRow = {
      id: 'prod-1',
      store_id: 'store-1',
      name: 'Organic Honey',
      sku: 'HONEY-01',
      category: 'Grocery',
      unit_price: 250,
      price: 250,
      cost_price: 180,
      stock_level: 0,
      reorder_point: 5,
    };

    const mockSingle = vi.fn().mockResolvedValue({ data: insertedRow, error: null });
    const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
    const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
    const mockSelectSingle = vi.fn().mockResolvedValue({ data: { stock_level: 0 }, error: null });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'products') {
        return {
          insert: mockInsert,
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: mockSelectSingle,
            }),
          }),
        };
      }
      return {};
    });
    (supabase.rpc as any).mockResolvedValue({ data: { ok: true }, error: null });

    await inventoryService.addProduct({
      name: 'Organic Honey',
      sku: 'HONEY-01',
      category: 'Grocery',
      price: 250,
      cost: 180,
      stockLevel: 25,
      reorderPoint: 5,
    });

    const insertPayload = mockInsert.mock.calls[0][0][0];
    expect(insertPayload).not.toHaveProperty('stock_level');
    expect(supabase.rpc).toHaveBeenCalledWith(
      'process_stock_adjustment',
      expect.objectContaining({
        p_store_id: 'store-1',
        p_product_id: 'prod-1',
        p_quantity: 25,
        p_action: 'add',
        p_idempotency_key: expect.any(String),
      })
    );
  });

  it('inventoryService.getBatches queries inventory_batches and avoids discounting already-expired batches', async () => {
    const pastDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const soonDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

    const mockOrder = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'batch-expired',
          store_id: 'store-1',
          product_id: 'prod-1',
          batch_number: 'B-OLD',
          quantity: 10,
          expiry_date: pastDate,
          products: { name: 'Expired Milk', price: 100 },
        },
        {
          id: 'batch-soon',
          store_id: 'store-1',
          product_id: 'prod-2',
          batch_number: 'B-SOON',
          quantity: 10,
          expiry_date: soonDate,
          products: { name: 'Fresh Paneer', price: 100 },
        },
      ],
      error: null,
    });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'inventory_batches') {
        return {
          select: vi.fn().mockReturnValue({ order: mockOrder }),
        };
      }
      throw new Error(`Unexpected table queried: ${table}`);
    });

    const batches = await inventoryService.getBatches();
    expect(supabase.from).toHaveBeenCalledWith('inventory_batches');
    expect(batches).toHaveLength(2);

    const expired = batches.find((b) => b.id === 'batch-expired')!;
    const soon = batches.find((b) => b.id === 'batch-soon')!;
    expect(expired.discountRate).toBe(0);
    expect(expired.discountedPrice).toBe(100);
    expect(soon.discountRate).toBeGreaterThan(0);
    expect(soon.discountedPrice).toBeLessThan(100);
  });

  it('khataService.addCustomer omits balance and addTransaction supplies p_idempotency_key', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'kh-1',
        store_id: 'store-1',
        name: 'Asha Kirana',
        phone: '9876543210',
        balance: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      error: null,
    });
    const mockInsert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ single: mockSingle }),
    });
    (supabase.from as any).mockReturnValue({ insert: mockInsert });
    (supabase.rpc as any).mockResolvedValue({ error: null });

    await khataService.addCustomer('Asha Kirana', '9876543210');
    const insertArg = mockInsert.mock.calls[0][0];
    expect(insertArg).not.toHaveProperty('balance');

    await khataService.addTransaction('kh-1', 'credit', 150, 'Milk crate');
    expect(supabase.rpc).toHaveBeenCalledWith(
      'process_khata_transaction',
      expect.objectContaining({
        p_store_id: 'store-1',
        p_customer_id: 'kh-1',
        p_amount: 150,
        p_type: 'credit',
        p_idempotency_key: expect.any(String),
      })
    );
  });

  it('loyaltyService.addCustomer omits points_balance and addTransaction supplies p_idempotency_key', async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'loy-1',
        store_id: 'store-1',
        name: 'Ramesh',
        phone: '9988776655',
        points_balance: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      error: null,
    });
    const mockInsert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ single: mockSingle }),
    });
    (supabase.from as any).mockReturnValue({ insert: mockInsert });
    (supabase.rpc as any).mockResolvedValue({ error: null });

    await loyaltyService.addCustomer('Ramesh', '9988776655');
    const insertArg = mockInsert.mock.calls[0][0];
    expect(insertArg).not.toHaveProperty('points_balance');

    await loyaltyService.addTransaction('loy-1', 'earn', 50, 'Order bonus');
    expect(supabase.rpc).toHaveBeenCalledWith(
      'process_loyalty_transaction',
      expect.objectContaining({
        p_store_id: 'store-1',
        p_customer_id: 'loy-1',
        p_points: 50,
        p_type: 'earn',
        p_idempotency_key: expect.any(String),
      })
    );
  });
});
