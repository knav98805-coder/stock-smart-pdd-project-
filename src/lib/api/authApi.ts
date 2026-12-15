import { supabase } from '../supabase/client';
import { Session, User } from '@supabase/supabase-js';

export function getSafeWebRedirectUrl(path: string = '/'): string {
  if (typeof window === 'undefined') return path;
  const origin = window.location.origin;
  const normalizedPath = path.startsWith('/') && !path.startsWith('//') ? path : '/';
  return `${origin}${normalizedPath}`;
}

export const authApi = {
  async getSession(): Promise<{ session: Session | null; user: User | null; error: Error | null }> {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      return { session, user: session?.user || null, error: null };
    } catch (error: any) {
      console.error("Auth API - Error fetching session:", error);
      return { session: null, user: null, error };
    }
  },

  onAuthStateChange(callback: (event: string, session: Session | null) => void) {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(callback);
    return subscription;
  },

  async signIn(email: string, password: string): Promise<{ data: any; error: Error | null }> {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) throw error;
      return { data, error: null };
    } catch (error: any) {
      console.error("Auth API - Error signing in:", error);
      return { data: null, error };
    }
  },

  async signInWithGoogle(): Promise<{ data: any; error: Error | null }> {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getSafeWebRedirectUrl('/auth/callback'),
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        }
      });
      if (error) throw error;
      return { data, error: null };
    } catch (error: any) {
      console.error("Auth API - Error with Google sign-in:", error);
      return { data: null, error };
    }
  },

  async signUp(email: string, password: string): Promise<{ data: any; error: Error | null }> {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: getSafeWebRedirectUrl('/auth/callback'),
        }
      });
      if (error) throw error;
      return { data, error: null };
    } catch (error: any) {
      console.error("Auth API - Error signing up:", error);
      return { data: null, error };
    }
  },

  async resendVerification(email: string): Promise<{ error: Error | null }> {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo: getSafeWebRedirectUrl('/auth/callback'),
        }
      });
      if (error) throw error;
      return { error: null };
    } catch (error: any) {
      console.error("Auth API - Error resending verification:", error);
      return { error };
    }
  },

  async signOut(): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return { error: null };
    } catch (error: any) {
      console.error("Auth API - Error signing out:", error);
      return { error };
    }
  },

  async resetPasswordForEmail(email: string): Promise<{ error: Error | null }> {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: getSafeWebRedirectUrl('/reset-password'),
      });
      if (error) throw error;
      return { error: null };
    } catch (error: any) {
      console.error("Auth API - Error resetting password:", error);
      return { error };
    }
  },

  async updatePassword(password: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      return { error: null };
    } catch (error: any) {
      console.error("Auth API - Error updating password:", error);
      return { error };
    }
  }
};
