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
        if (typeof window !== 'undefined') {
          const searchParams = new URLSearchParams(window.location.search);
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

          const callbackError =
            hashParams.get('error_description') ||
            searchParams.get('error_description') ||
            hashParams.get('error') ||
            searchParams.get('error');

          if (callbackError) {
            setError(new Error(mapAuthCallbackError(callbackError)));
            window.history.replaceState(null, '', window.location.pathname);
          }

          const callbackType = searchParams.get('type') || hashParams.get('type');
          if (callbackType === 'recovery') {
            setIsPasswordRecoveryMode(true);
          }

          // Fallback PKCE exchange or token_hash verification if not already processed by detectSessionInUrl
          const code = searchParams.get('code');
          const tokenHash = searchParams.get('token_hash');

          if (code && !callbackError) {
            const { session: existingSession } = await authApi.getSession();
            if (!existingSession && typeof supabase?.auth?.exchangeCodeForSession === 'function') {
              const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
              if (exchangeErr && mounted) {
                setError(new Error(mapAuthCallbackError(exchangeErr.message)));
              }
            }
            window.history.replaceState(
              null,
              '',
              window.location.pathname === '/auth/callback' ? '/' : window.location.pathname
            );
          } else if (tokenHash && callbackType && !callbackError) {
            if (typeof supabase?.auth?.verifyOtp === 'function') {
              const { error: otpErr } = await supabase.auth.verifyOtp({
                token_hash: tokenHash,
                type: callbackType as any,
              });
              if (otpErr && mounted) {
                setError(new Error(mapAuthCallbackError(otpErr.message)));
              }
            }
            window.history.replaceState(
              null,
              '',
              window.location.pathname === '/auth/callback' ? '/' : window.location.pathname
            );
          } else if (
            (hashParams.has('access_token') || window.location.pathname === '/auth/callback') &&
            !callbackError
          ) {
            // Strip sensitive hash tokens after supabase-js processes them
            await authApi.getSession();
            window.history.replaceState(
              null,
              '',
              window.location.pathname === '/auth/callback' ? '/' : window.location.pathname
            );
          }
        }

        const { session: currentSession, user: currentUser, error: fetchError } = await authApi.getSession();

        if (!mounted) return;

        if (fetchError) {
          setError(fetchError);
        } else {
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
