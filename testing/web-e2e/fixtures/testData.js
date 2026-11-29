export const testData = {
  auth: {
    validUser: {
      email: 'owner@stocksmart.local',
      password: 'SecureStockPassword2026!'
    },
    invalidUser: {
      email: 'unregistered.retailer@example.com',
      password: 'NonExistentPassword999!'
    },
    malformedEmail: 'invalid-email-string'
  },
  products: [
    {
      name: 'Aashirvaad Shudh Chakki Atta 5kg',
      sku: 'SKU-WHEAT-001',
      category: 'Grains & Staples',
      price: 245.00,
      stockLevel: 45,
      minThreshold: 10,
      expiryDays: 90
    },
    {
      name: 'Amul Taaza Fresh Toned Milk 1L',
      sku: 'SKU-DAIRY-002',
      category: 'Dairy & Perishables',
      price: 54.00,
      stockLevel: 12,
      minThreshold: 15,
      expiryDays: 3
    },
    {
      name: 'Tata Salt Vacuum Evaporated 1kg',
      sku: 'SKU-SPICE-003',
      category: 'Spices & Seasoning',
      price: 28.00,
      stockLevel: 80,
      minThreshold: 20,
      expiryDays: 365
    }
  ],
  khata: {
    customerName: 'Ramesh Sharma',
    customerPhone: '9876543210',
    creditLimit: 5000.00,
    initialBalance: 0.00
  },
  suppliers: [
    {
      name: 'Metro Cash & Carry Hub',
      contactPerson: 'Sunil Verma',
      phone: '9123456780',
      category: 'General FMCG'
    }
  ]
};

export default testData;
