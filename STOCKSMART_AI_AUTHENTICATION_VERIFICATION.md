# StockSmart AI — Authentication Verification & Access Control Report

**Date:** November 30, 2026  
**Repository:** [https://github.com/navkumar1632006-debug/stock-smart-project-](https://github.com/navkumar1632006-debug/stock-smart-project-)  
**Active Release Branch:** `deploy-stocksmart-live`  
**Authentication Provider:** Supabase Auth (GoTrue v2)  
**Supabase Instance URL:** `https://dsshzxopmfxzzihhiopi.supabase.co`  

---

## 1. Executive Summary & Live Verification Findings

StockSmart AI uses **Supabase Auth** as its single, unified authentication provider across both its web application and its Android mobile app.

On November 30, 2026, a live HTTP audit of the Supabase project settings endpoint (`GET https://dsshzxopmfxzzihhiopi.supabase.co/auth/v1/settings`) was performed using the public publishable anon key. The live response verified the following configuration:

```json
{
  "disable_signup": false,
  "mailer_autoconfirm": false,
  "phone_autoconfirm": false,
  "sms_provider": "twilio",
  "mfa": { "totp": false },
  "saml": { "enabled": false },
  "external": {
    "anonymous_users": false,
    "apple": false,
    "azure": false,
    "bitbucket": false,
    "discord": false,
    "facebook": false,
    "figma": false,
    "github": false,
    "gitlab": false,
    "google": true,
    "kakao": false,
    "keycloak": false,
    "linkedin": false,
    "notion": false,
    "slack": false,
    "spotify": false,
    "twitch": false,
    "twitter": false,
    "workos": false,
    "zoom": false
  }
}
```

### Key Verification Takeaways:
1. **Email Verification is Strictly Enforced (`mailer_autoconfirm: false`):** Users signing up with email and password MUST verify their email address before their account becomes fully authenticated.
2. **Google OAuth is Active (`external.google: true`):** Google Single Sign-On (SSO) is enabled on the Supabase backend.
3. **Public Signup is Open (`disable_signup: false`):** Store owners and managers can self-register their stores.

---

## 2. Authentication Flows & Implementation

### 2.1 User Registration Flow (Email + Password)
1. **User Action:** User fills out Store Name, Email, Password, and Phone in `Signup.tsx` (Web) or `SignupScreen.tsx` (Android).
2. **Backend Interaction:** Calls `supabase.auth.signUp({ email, password, options: { data: { full_name, store_name, phone } } })`.
3. **Email Confirmation Trigger:** Because `mailer_autoconfirm` is `false`, Supabase issues an activation email containing a secure token.
4. **User Feedback:** The UI renders an informative pending-verification state instructing the user to check their email inbox.

### 2.2 User Login & Session Hydration
1. **User Action:** User enters registered credentials in `Login.tsx` / `LoginScreen.tsx`.
2. **Backend Interaction:** Calls `supabase.auth.signInWithPassword({ email, password })`.
3. **Session Issuance:** On valid credentials and confirmed email, Supabase issues a cryptographically signed JWT access token (expiry: 3600 seconds) and a secure refresh token.
4. **Session Storage:**
   - **Web:** Persisted securely in browser storage by `@supabase/supabase-js`.
   - **Android:** Persisted in `@react-native-async-storage/async-storage` via the custom storage adapter configured in `mobile/src/lib/supabase.ts`.
5. **Role-Based Provisioning:** Upon session initialization, `src/hooks/useAuth.tsx` fetches the user's store association and role from `store_users` to dynamically configure navigation privileges.

### 2.3 Password Reset & Recovery
1. **Request:** User clicks "Forgot Password" and enters their email.
2. **Action:** Application calls `supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset-password` })`.
3. **Handling:**
   - **Web:** The application intercepts `/reset-password` in `src/App.tsx` and renders `src/pages/ResetPassword.tsx`.
   - **Android:** Handled via deep-linking scheme `stocksmart://reset-password`, routed into `mobile/src/screens/SetNewPasswordScreen.tsx`.
4. **Completion:** Calls `supabase.auth.updateUser({ password: newPassword })` and redirects the user to login.

### 2.4 Google OAuth Single Sign-On
1. **Trigger:** User clicks "Continue with Google".
2. **Action:** Invokes `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: ... } })`.
3. **Consent:** User authorizes via Google consent screen.
4. **Callback:** Google redirects back to Supabase auth handler, which verifies the OAuth code and redirects to the application's redirect allowlist URL.

---

## 3. Required Supabase Dashboard URL Configuration

To ensure seamless authentication redirects across both Web and Android, the following URLs must be registered in the **Supabase Dashboard** -> **Authentication** -> **URL Configuration**:

### 3.1 Site URL
```
https://<your-render-service-name>.onrender.com
```

### 3.2 Redirect URLs (Allowlist)
Add every one of the following URI patterns to the redirect allowlist:

| Redirect URI Pattern | Purpose / Client |
| :--- | :--- |
| `https://<your-render-service-name>.onrender.com/**` | Production Render Web App all-route wildcard callback |
| `https://<your-render-service-name>.onrender.com/reset-password` | Production Web password recovery callback |
| `stocksmart://auth/callback` | Android native mobile OAuth & email verification callback |
| `stocksmart://reset-password` | Android native mobile password reset deep link |
| `http://localhost:5173/**` | Local Vite web development server |
| `http://localhost:3000/**` | Local Express Docker container server |

---

## 4. Role-Based Access Control (RBAC) Matrix

StockSmart AI defines four operational retail roles managed via `store_users.role`:

| Feature / Action | Owner | Manager | Cashier | Staff |
| :--- | :---: | :---: | :---: | :---: |
| **Store Profile & Settings** | Full Access | View Only | No Access | No Access |
| **Staff & RBAC Management** | Full Access | View Only | No Access | No Access |
| **Delete Products / Batches** | Full Access | Full Access | No Access | No Access |
| **Purchase Orders & Procurement** | Full Access | Full Access | No Access | No Access |
| **POS Billing & Sales Recording** | Full Access | Full Access | Full Access | Full Access |
| **Stock Adjustments / Audits** | Full Access | Full Access | Full Access | View Only |
| **Digital Khata Credit Entries** | Full Access | Full Access | Full Access | No Access |
| **View Profit Margins & Costs** | Full Access | Full Access | No Access | No Access |
| **AI Assistant & Morning Briefing** | Full Access | Full Access | Full Access | Full Access |

---

## 5. Security & Session Integrity Checks

1. **Token Auto-Refresh:** Enabled on both web and mobile clients (`autoRefreshToken: true`).
2. **Expired Session Interception:** `App.tsx` and `AuthContext.tsx` capture auth state changes via `supabase.auth.onAuthStateChange()`. Expired or revoked refresh tokens clear local state and return the user to the login screen without unhandled exceptions.
3. **No Private Keys in Client:** Neither the client bundle nor the Android APK contains the `SUPABASE_SERVICE_ROLE_KEY`. All client interactions are bound by the public anon key and strictly enforced by database Row Level Security.
