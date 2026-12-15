import React, { useState } from 'react';
import { RetailDashboard } from './components/RetailDashboard';
import { OnboardingWalkthrough } from './components/OnboardingWalkthrough';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { ResetPassword } from './pages/ResetPassword';
import { CustomerMarketplace } from './pages/CustomerMarketplace';
import { useAuth } from './hooks/useAuth';
import { Loader2, AlertCircle } from 'lucide-react';

import { InventoryProvider } from './context/InventoryContext';

export default function App() {
  const { isAuthenticated, isLoading, isPasswordRecoveryMode, error, clearError } = useAuth();
  const [isLoginMode, setIsLoginMode] = useState(true);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600">Restoring secure session...</p>
      </div>
    );
  }

  // Handle global auth callback errors (e.g. expired verification links or cancelled OAuth)
  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-6 rounded-2xl shadow-xl max-w-md w-full text-center border border-rose-100">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50">
            <AlertCircle className="w-6 h-6 text-rose-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Authentication Error</h2>
          <p className="text-slate-600 mb-6 text-sm">{error.message}</p>
          <button
            onClick={() => {
              clearError();
              window.history.replaceState(null, '', '/');
            }}
            className="w-full bg-indigo-600 text-white rounded-xl py-2.5 font-medium hover:bg-indigo-700 transition-colors"
          >
            Return to Sign In
          </button>
        </div>
      </div>
    );
  }

  if (window.location.pathname === '/reset-password' || isPasswordRecoveryMode) {
    return <ResetPassword />;
  }

  if (window.location.pathname === '/marketplace') {
    return <CustomerMarketplace />;
  }

  if (!isAuthenticated) {
    if (isLoginMode) {
      return <Login onNavigateSignup={() => setIsLoginMode(false)} />;
    } else {
      return <Signup onNavigateLogin={() => setIsLoginMode(true)} />;
    }
  }

  return (
    <InventoryProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
        <OnboardingWalkthrough />
        <RetailDashboard />
      </div>
    </InventoryProvider>
  );
}
