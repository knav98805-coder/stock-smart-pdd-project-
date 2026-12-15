# StockSmart AI — Frontend & Mobile Architecture

## 1. Web Application Architecture (`src/`)
- **Entry & Routing (`src/App.tsx`):**
  - Uses `useAuth()` (`src/hooks/useAuth.tsx`) to track Supabase authentication state.
  - Public routes via `window.location.pathname`: `/reset-password` (`src/pages/ResetPassword.tsx`), `/marketplace` (`src/pages/CustomerMarketplace.tsx`), and unauthenticated `Login.tsx` / `Signup.tsx`.
  - Authenticated workspace: wraps `RetailDashboard.tsx` and `OnboardingWalkthrough.tsx` inside `InventoryProvider` (`src/context/InventoryContext.tsx`).
- **Layout & Core Modules (`src/components/`):**
  - `layout/AppShell.tsx` + `layout/Sidebar.tsx` + `StoreSelector.tsx` + `UserMenu.tsx` + `NotificationBell.tsx`.
  - **Retail Operations:** `RetailDashboard.tsx`, `inventory/InventoryDashboard.tsx`, `inventory/ProductForm.tsx`, `inventory/ProductTable.tsx`, `inventory/BatchManagement.tsx`, `inventory/StockMovementHistory.tsx`.
  - **POS & Billing:** `pos/POSDashboard.tsx`, `BarcodeScanner.tsx` (`html5-qrcode`), `pos/InvoiceModal.tsx`, `pos/InvoiceHistory.tsx`.
  - **Expiry & Marketplace:** `expiry/ExpiryDashboard.tsx`, `expiry/DiscountRecommendationModal.tsx`, `HyperlocalMarketplace.tsx`.
  - **AI & Forecasting:** `AIMorningBriefing.tsx`, `AIRetailAssistant.tsx`, `DemandForecastDashboard.tsx`, `SalesForecastChart.tsx` (Recharts).
  - **Khata, Loyalty, Suppliers & RBAC:** `DigitalKhata.tsx`, `LoyaltyManager.tsx`, `SupplierManagement.tsx`, `SmartReorderPO.tsx`, `SupplyChainAnalytics.tsx`, `RBACDashboard.tsx`, `AccessControlFamily.tsx`.

---

## 2. Android Mobile Application Architecture (`mobile/`)
- **Entry & Navigation (`mobile/App.tsx`):**
  - Uses `AuthProvider` (`mobile/src/context/AuthContext.tsx`) and `@react-navigation/native`.
  - **Auth Stack (`RootStack`):** `SplashScreen`, `LoginScreen`, `SignupScreen`, `EmailVerificationScreen`, `ResetPasswordScreen`, `SetNewPasswordScreen`.
  - **Bottom Tabs (`MainTabNavigator`):** `DashboardScreen`, `POSScreen`, `InventoryScreen` (integrates `BarcodeScannerModal.tsx` with `expo-camera`), `ForecastsScreen`, and `More`.
  - **More Stack (`MoreStackNavigator`):** `DigitalKhataScreen`, `InvoicesScreen`, `SuppliersScreen`, `MarketplaceScreen`, `NotificationsScreen`, `RBACScreen`.
- **Mobile API Layer (`mobile/src/lib/api/`):**
  - Mirrors web services: `authApi.ts`, `inventoryApi.ts`, `khataApi.ts`, `marketplaceApi.ts`, `rbacApi.ts`, `realtime.ts`, `salesApi.ts`, `storeApi.ts`, `supplierApi.ts`.

---

## 3. State Management & User Interaction Flow (4-Level Explanation)
- **Level 1 (Beginner):** Both the website and the Android app remember who is logged in, fetch your shop's products and sales from Supabase, and update the screen immediately when you scan a barcode or complete a sale.
- **Level 2 (Technical):** Web state is centralized in `InventoryContext` (`src/context/InventoryContext.tsx`) and `useAuth` (`src/hooks/useAuth.tsx`), while mobile uses `AuthContext` (`mobile/src/context/AuthContext.tsx`) with `@react-native-async-storage/async-storage` persistence and Supabase Realtime subscriptions (`mobile/src/lib/api/realtime.ts`).
- **Level 3 (Actual Code):** `src/App.tsx` gates `RetailDashboard` behind `isAuthenticated`, while `mobile/App.tsx` switches between auth screens and `MainTabNavigator` using `AuthContext`.
- **Level 4 (Viva Answer):** *"Our web SPA uses React Context (`InventoryContext` and `useAuth`) with Tailwind CSS, and our Android client uses React Navigation with Bottom Tabs and Native Stacks backed by AsyncStorage and the same Supabase RPCs."*
