import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { authApi } from '../lib/api/authApi';
import { supabase } from '../lib/supabase/client';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isPasswordRecoveryMode: boolean;
  error: Error | null;
  clearError: () => void;
  clearRecoveryMode: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Single-flight lock to prevent React.StrictMode double-mount from exchanging a PKCE code twice
let inFlightCallbackUrl: string | null = null;
let inFlightCallbackPromise: Promise<{ error: Error | null; recovery: boolean }> | null = null;
const processedCallbackUrls = new Set<string>();

export function __resetAuthCallbackLockForTests() {
  inFlightCallbackUrl = null;
  inFlightCallbackPromise = null;
  processedCallbackUrls.clear();
}

function mapAuthCallbackError(rawError: string): string {
  const decoded = decodeURIComponent(rawError.replace(/\+/g, ' '));
  const lower = decoded.toLowerCase();
  if (lower.includes('access_denied') || lower.includes('cancelled') || lower.includes('canceled')) {
    return 'Google sign-in was cancelled. You can try again or sign in with email and password.';
  }
  if (lower.includes('already confirmed') || lower.includes('already verified')) {
    return 'Your email is already verified. Please sign in with your credentials.';
  }
  if (lower.includes('expired') || lower.includes('otp_expired') || lower.includes('invalid')) {
    return 'This verification or password reset link is invalid or has expired. Please request a new link.';
  }
  return decoded;
}

function logAuthStage(stage: string, details: Record<string, unknown>) {
  console.info('[StockSmart Auth]', { stage, ...details });
}

async function processUrlCallbackOnce(): Promise<{ error: Error | null; recovery: boolean }> {
  if (typeof window === 'undefined') {
    return { error: null, recovery: false };
  }

  const currentHref = window.location.href;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  const callbackError =
    hashParams.get('error_description') ||
    searchParams.get('error_description') ||
    hashParams.get('error') ||
    searchParams.get('error');

  const callbackType = searchParams.get('type') || hashParams.get('type');
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const accessToken = hashParams.get('access_token') || searchParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token') || searchParams.get('refresh_token');
  const isAuthCallbackRoute = window.location.pathname === '/auth/callback';

  const hasCallbackParams = Boolean(
    callbackError || code || tokenHash || accessToken || isAuthCallbackRoute
  );

  if (!hasCallbackParams) {
    return { error: null, recovery: callbackType === 'recovery' };
  }

  if (processedCallbackUrls.has(currentHref)) {
    return { error: null, recovery: callbackType === 'recovery' };
  }

  if (inFlightCallbackPromise && inFlightCallbackUrl === currentHref) {
    return inFlightCallbackPromise;
  }

  inFlightCallbackUrl = currentHref;
  inFlightCallbackPromise = (async () => {
    let resultError: Error | null = null;
    const isRecovery = callbackType === 'recovery';

    logAuthStage('callback_start', {
      pathname: window.location.pathname,
      hasCode: Boolean(code),
      hasTokenHash: Boolean(tokenHash),
      hasAccessToken: Boolean(accessToken),
      hasError: Boolean(callbackError),
      recovery: isRecovery,
    });

    try {
      if (callbackError) {
        logAuthStage('callback_provider_error', { pathname: window.location.pathname });
        resultError = new Error(mapAuthCallbackError(callbackError));
      } else if (code) {
        const { session: existingSession } = await authApi.getSession();
        if (!existingSession && typeof supabase?.auth?.exchangeCodeForSession === 'function') {
          logAuthStage('pkce_exchange_start', { pathname: window.location.pathname });
          const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) {
            // Re-check session in case another listener/tab already completed the exchange
            const { session: retrySession } = await authApi.getSession();
            if (!retrySession) {
              logAuthStage('pkce_exchange_error', { pathname: window.location.pathname });
              resultError = new Error(mapAuthCallbackError(exchangeErr.message));
            } else {
              logAuthStage('pkce_exchange_recovered_existing_session', { pathname: window.location.pathname });
            }
          } else {
            logAuthStage('pkce_exchange_success', { pathname: window.location.pathname });
          }
        } else {
          logAuthStage('pkce_skipped_existing_session', { pathname: window.location.pathname });
        }
      } else if (tokenHash && callbackType && typeof supabase?.auth?.verifyOtp === 'function') {
        logAuthStage('otp_verify_start', { pathname: window.location.pathname, recovery: isRecovery });
        const { error: otpErr } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: callbackType as any,
        });
        if (otpErr) {
          logAuthStage('otp_verify_error', { pathname: window.location.pathname });
          resultError = new Error(mapAuthCallbackError(otpErr.message));
        } else {
          logAuthStage('otp_verify_success', { pathname: window.location.pathname });
        }
      } else if (accessToken && refreshToken && typeof supabase?.auth?.setSession === 'function') {
        logAuthStage('implicit_session_start', { pathname: window.location.pathname });
        const { error: setErr } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (setErr) {
          logAuthStage('implicit_session_error', { pathname: window.location.pathname });
          resultError = new Error(mapAuthCallbackError(setErr.message));
        } else {
          logAuthStage('implicit_session_success', { pathname: window.location.pathname });
        }
      }

      processedCallbackUrls.add(currentHref);
      const cleanPath = isAuthCallbackRoute ? '/' : window.location.pathname;
      window.history.replaceState(null, '', cleanPath);
      logAuthStage('callback_complete', { cleanPath, hasError: Boolean(resultError), recovery: isRecovery });
    } catch (err: any) {
      logAuthStage('callback_exception', { pathname: window.location.pathname });
      resultError = err instanceof Error ? err : new Error(String(err));
    } finally {
      inFlightCallbackUrl = null;
      inFlightCallbackPromise = null;
    }

    return { error: resultError, recovery: isRecovery };
  })();

  return inFlightCallbackPromise;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;

    async function initializeAuth() {
      try {
        const { error: cbError, recovery } = await processUrlCallbackOnce();
        if (!mounted) return;

        if (recovery) {
          setIsPasswordRecoveryMode(true);
        }

        if (cbError) {
          setError(cbError);
        }

        const { session: currentSession, user: currentUser, error: fetchError } = await authApi.getSession();

        if (!mounted) return;

        if (fetchError && !cbError) {
          setError(fetchError);
        } else if (currentSession) {
          setSession(currentSession);
          setUser(currentUser);
        }
      } catch (err: any) {
        if (mounted) setError(err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    initializeAuth();

    const subscription = authApi.onAuthStateChange((event, newSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecoveryMode(true);
      }
      if (event === 'SIGNED_OUT') {
        setIsPasswordRecoveryMode(false);
      }
      setSession(newSession);
      setUser(newSession?.user || null);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe?.();
    };
  }, []);

  const value: AuthContextType = {
    session,
    user,
    isLoading,
    isAuthenticated: !!session,
    isPasswordRecoveryMode,
    error,
    clearError: () => setError(null),
    clearRecoveryMode: () => setIsPasswordRecoveryMode(false),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
