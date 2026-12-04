import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Login } from '../../pages/Login';
import { SupplierManagement } from '../SupplierManagement';
import { HardwareSimulators } from '../HardwareSimulators';
import { authApi } from '../../lib/api/authApi';
import { supplierService } from '../../lib/services/supplierService';
import type { Product } from '../../types/retail';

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
    render(
      <Login
        onLoginSuccess={vi.fn()}
        onNavigateToSignup={vi.fn()}
        onNavigateToReset={vi.fn()}
      />
    );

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
});
