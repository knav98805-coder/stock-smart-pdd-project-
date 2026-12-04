import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Login } from '../../pages/Login';
import { CustomerMarketplace } from '../../pages/CustomerMarketplace';
import { SupplierManagement } from '../SupplierManagement';
import { HardwareSimulators } from '../HardwareSimulators';
import { BatchManagement } from '../inventory/BatchManagement';
import { DigitalKhata } from '../DigitalKhata';
import { authApi } from '../../lib/api/authApi';
import { supplierService } from '../../lib/services/supplierService';
import { khataService } from '../../lib/services/khataService';
import { supabase } from '../../lib/supabase/client';
import type { Product, InventoryBatch } from '../../types/retail';

const mockBatches: InventoryBatch[] = [];

vi.mock('../../context/InventoryContext', () => ({
  useInventory: () => ({
    products: [],
    batches: mockBatches,
    auditLogs: [],
    isLoading: false,
    error: null,
    refreshData: vi.fn(),
  }),
}));

vi.mock('../../lib/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    },
  },
}));

vi.mock('../../lib/services/khataService', () => ({
  khataService: {
    getCustomers: vi.fn().mockResolvedValue([
      {
        id: 'kh-cust-1',
        store_id: 'store-1',
        name: 'Suresh Kirana',
        phone: '9876543210',
        balance: 500,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]),
    addCustomer: vi.fn(),
    addTransaction: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../../lib/api/authApi', () => ({
  authApi: {
    signIn: vi.fn(),
    signInWithGoogle: vi.fn().mockResolvedValue({ data: { provider: 'google', url: 'https://accounts.google.com' }, error: null }),
  },
}));

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: null,
    session: null,
    loading: false,
    authResolved: true,
    activeStoreId: null,
    setActiveStoreId: vi.fn(),
  }),
}));

vi.mock('../../lib/services/supplierService', () => ({
  supplierService: {
    getSuppliers: vi.fn().mockResolvedValue([
      {
        id: 'sup-real-1',
        storeId: 'store-1',
        name: 'Metro Cash & Carry Real',
        contactInfo: '+91-9811112222',
        reliabilityScore: 98,
      },
    ]),
    addSupplier: vi.fn().mockResolvedValue(undefined),
    deleteSupplier: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('StockSmart UI Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Login renders Google OAuth button and invokes authApi.signInWithGoogle', async () => {
    render(<Login onNavigateSignup={vi.fn()} />);

    const googleBtn = screen.getByRole('button', { name: /continue with google/i });
    expect(googleBtn).toBeInTheDocument();
    fireEvent.click(googleBtn);

    await waitFor(() => {
      expect(authApi.signInWithGoogle).toHaveBeenCalledTimes(1);
    });
  });

  it('SupplierManagement loads suppliers from real supplierService rather than hardcoded mocks', async () => {
    render(<SupplierManagement />);

    await waitFor(() => {
      expect(supplierService.getSuppliers).toHaveBeenCalled();
      expect(screen.getByText('Metro Cash & Carry Real')).toBeInTheDocument();
    });
  });

  it('HardwareSimulators audits live products prop instead of hardcoded IDs', async () => {
    const onTriggerRefresh = vi.fn();
    const onFilterProducts = vi.fn();
    const liveProducts: Product[] = [
      {
        id: 'prod-live-99',
        name: 'Aashirvaad Atta 5kg',
        sku: 'ATTA-5KG',
        category: 'Staples',
        price: 280,
        cost: 230,
        stockLevel: 2,
        reorderPoint: 5,
      },
    ];

    render(
      <HardwareSimulators
        products={liveProducts}
        onTriggerRefresh={onTriggerRefresh}
        onFilterProducts={onFilterProducts}
      />
    );

    const scanBtn = screen.getByRole('button', { name: /trigger shelf vision scanner/i });
    fireEvent.click(scanBtn);

    await waitFor(
      () => {
        expect(onTriggerRefresh).toHaveBeenCalledTimes(1);
        expect(screen.getByText(/Aashirvaad Atta 5kg/i)).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
  });

  it('BatchManagement Filter Expired button isolates past-expiry batches from today and future batches', () => {
    const today = new Date();
    const fmt = (offsetDays: number) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    mockBatches.length = 0;
    mockBatches.push(
      {
        id: 'b-past',
        productId: 'p1',
        productName: 'Expired Curd',
        batchNumber: 'LOT-PAST',
        expiryDate: fmt(-2),
        initialQuantity: 10,
        currentQuantity: 5,
        originalPrice: 40,
        discountRate: 0,
        discountedPrice: 40,
      },
      {
        id: 'b-today',
        productId: 'p2',
        productName: 'Today Bread',
        batchNumber: 'LOT-TODAY',
        expiryDate: fmt(0),
        initialQuantity: 10,
        currentQuantity: 4,
        originalPrice: 35,
        discountRate: 0.5,
        discountedPrice: 17.5,
      },
      {
        id: 'b-future',
        productId: 'p3',
        productName: 'Fresh Rice',
        batchNumber: 'LOT-FUTURE',
        expiryDate: fmt(15),
        initialQuantity: 20,
        currentQuantity: 20,
        originalPrice: 120,
        discountRate: 0,
        discountedPrice: 120,
      }
    );

    render(<BatchManagement />);
    expect(screen.getByText('Expired Curd')).toBeInTheDocument();
    expect(screen.getByText('Today Bread')).toBeInTheDocument();
    expect(screen.getByText('Fresh Rice')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /filter expired/i }));
    expect(screen.getByText('Expired Curd')).toBeInTheDocument();
    expect(screen.queryByText('Today Bread')).not.toBeInTheDocument();
    expect(screen.queryByText('Fresh Rice')).not.toBeInTheDocument();
  });

  it('DigitalKhata records payment on existing customer via khataService.addTransaction', async () => {
    render(<DigitalKhata />);

    await waitFor(() => {
      expect(screen.getByText('Suresh Kirana')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    const amountInput = screen.getByPlaceholderText('Amount ₹');
    fireEvent.change(amountInput, { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(khataService.addTransaction).toHaveBeenCalledWith(
        'kh-cust-1',
        'debit',
        200,
        'Payment received'
      );
    });
  });

  it('CustomerMarketplace surfaces sign-in prompt when unauthenticated RLS blocks public catalog queries', async () => {
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'stores') {
        return { select: vi.fn().mockResolvedValue({ data: null, error: { message: 'JWT required' } }) };
      }
      return {
        select: vi.fn().mockReturnValue({
          gt: vi.fn().mockResolvedValue({ data: null, error: { message: 'JWT required' } }),
        }),
      };
    });

    render(<CustomerMarketplace />);

    await waitFor(() => {
      expect(screen.getByText(/sign in with your stocksmart account/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /sign in to continue/i })).toBeInTheDocument();
    });
    expect(screen.queryByText('Detecting Location...')).not.toBeInTheDocument();
  });
});
