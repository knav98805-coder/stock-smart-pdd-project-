# StockSmart AI — Android Mobile App Verification & Architecture Audit

**Date:** November 30, 2026  
**Repository:** [https://github.com/navkumar1632006-debug/stock-smart-project-](https://github.com/navkumar1632006-debug/stock-smart-project-)  
**Active Release Branch:** `deploy-stocksmart-live`  
**Mobile Root Directory:** `mobile/`  
**Mobile Framework:** React Native / Expo SDK 52  
**Target Package:** `com.stocksmart.app`  

---

## 1. Executive Summary & Cross-Platform Alignment

StockSmart AI includes a dedicated native Android application built with React Native and Expo. The mobile client provides store owners, managers, and staff with full mobility across retail aisles, warehouse shelves, and POS checkout counters.

### Key Cross-Platform Verification Points:
1. **Unified Backend Architecture:** The Android application connects to the exact same Supabase PostgreSQL project (`dsshzxopmfxzzihhiopi`) and utilizes identical stored procedures and Row Level Security rules as the web client.
2. **Deep-Linking & Verification:** Configured with custom scheme `stocksmart://`, enabling mobile users to click email verification and password reset links directly into native screens.
3. **Native Hardware Integration:** Built-in camera barcode scanning via `expo-camera` eliminates the need for expensive dedicated barcode scanning hardware.
4. **Session Persistence:** Securely persists authentication tokens across device reboots and app restarts using `@react-native-async-storage/async-storage`.

---

## 2. Configuration & Manifest Audit

### 2.1 `mobile/app.json` Configuration
```json
{
  "expo": {
    "name": "StockSmart",
    "slug": "stocksmart",
    "version": "1.0.0",
    "scheme": "stocksmart",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "light",
    "android": {
      "package": "com.stocksmart.app",
      "permissions": [
        "android.permission.CAMERA"
      ],
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/android-icon-foreground.png",
        "backgroundImage": "./assets/android-icon-background.png",
        "monochromeImage": "./assets/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false
    },
    "plugins": [
      "expo-web-browser",
      [
        "expo-camera",
        {
          "cameraPermission": "Allow StockSmart to access your camera to scan barcodes and manage inventory."
        }
      ]
    ],
    "extra": {
      "eas": {
        "projectId": "97678e89-f36f-4cd7-942e-2e0dd915f02e"
      }
    }
  }
}
```

### 2.2 Permissions Audit
* `android.permission.CAMERA`: Strictly declared for barcode scanning. A descriptive permission disclosure string is configured in compliance with Google Play Developer Policy.
* No extraneous permissions (location, contacts, SMS, external storage) are requested.

---

## 3. Data Layer & Supabase Parity

### 3.1 Supabase Client Initialization (`mobile/src/lib/supabase.ts`)
```typescript
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://dsshzxopmfxzzihhiopi.supabase.co';
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_nS_gWJnmUoR1XFs-yFUqcw_NSwwgsxd';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

* **Polyfill:** `react-native-url-polyfill/auto` ensures standards-compliant WHATWG URL parsing on Android JavaScript runtimes (Hermes).
* **Storage Adapter:** AsyncStorage is bound as the token storage engine.
* **Auto-Refresh:** Enabled (`autoRefreshToken: true`), refreshing access tokens in the background before expiration.

---

## 4. Mobile Navigation & Screen Inventory

The Android client architecture mirrors the web platform through React Navigation 6:

```
[ Root Navigation Stack ]
  |
  +-- [ Auth Stack ] (When unauthenticated)
  |     |-- LoginScreen
  |     |-- SignupScreen
  |     |-- EmailVerificationScreen
  |     |-- ResetPasswordScreen
  |     +-- SetNewPasswordScreen
  |
  +-- [ Main Tab Navigator ] (When authenticated)
        |-- Tab 1: DashboardScreen (Retail metrics, daily revenue, low stock alerts)
        |-- Tab 2: POSScreen (Mobile barcode scanning, cart management, checkout)
        |-- Tab 3: InventoryScreen (Product catalog, stock levels, batch details)
        |-- Tab 4: ForecastsScreen (AI replenishment recommendations, demand trends)
        +-- Tab 5: MoreScreen (Sub-navigation to operational modules)
              |
              +-- [ More Stack Navigator ]
                    |-- DigitalKhataScreen (Customer credit ledger & repayments)
                    |-- InvoicesScreen (Past receipts & PDF generation)
                    |-- SuppliersScreen (Vendor directory & procurement)
                    |-- MarketplaceScreen (Hyperlocal consumer discount board)
                    |-- NotificationsScreen (Expiry & low-stock alerts)
                    +-- RBACScreen (Staff members & role assignments)
```

---

## 5. Native Barcode Scanner Implementation

### Source: `mobile/src/components/BarcodeScannerModal.tsx`
* **Technology:** `expo-camera` with `onBarcodeScanned` listener.
* **Supported Barcode Symbologies:** EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, and QR Code.
* **Scanning UX:**
  - Full-screen modal overlay with target viewfinder frame.
  - Haptic feedback / audio confirmation on successful decode.
  - Automatic lookup against `inventoryApi.getProductByBarcode(data)`.
  - Fast-action buttons: "Add to POS Cart" or "Inspect Batch Expiry".

---

## 6. Network Resilience & Error Handling

1. **Network Interruption Handling:** API calls wrapped in `try/catch` handlers with user-friendly alerts (`Alert.alert("Network Issue", "Could not reach the store server...")`).
2. **Realtime Updates:** Subscribed to Supabase Realtime channel (`mobile/src/lib/api/realtime.ts`) to receive live inventory changes initiated from web terminals or other mobile devices.
3. **Session Recovery:** When an expired session cannot be refreshed, the mobile auth provider clears AsyncStorage and routes smoothly to `LoginScreen` without crashing.

---

## 7. Mobile Build & Release Readiness

* **EAS Build Project ID:** `97678e89-f36f-4cd7-942e-2e0dd915f02e`.
* **Build Profiles:** Configured in `mobile/eas.json` for `preview` (internal APK distribution) and `production` (Google Play App Bundle `.aab`).
* **Cross-Client Consistency:** Any product added, batch updated, or sale processed on Android is immediately reflected in the Web Dashboard and vice versa.
