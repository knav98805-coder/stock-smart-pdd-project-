import { createClient, SupabaseClient } from '@supabase/supabase-js';

const PRODUCTION_SUPABASE_REF = 'dsshzxopmfxzzihhiopi';
const appEnv = (import.meta as any)?.env?.VITE_APP_ENV || (import.meta as any)?.env?.MODE || (typeof process !== 'undefined' ? process.env?.VITE_APP_ENV || process.env?.APP_ENV : '') || '';
const supabaseUrl = (import.meta as any)?.env?.VITE_SUPABASE_URL || (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_URL : '') || '';
const supabaseKey = (import.meta as any)?.env?.VITE_SUPABASE_ANON_KEY || (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_ANON_KEY : '') || '';

export function validateSupabaseEnv(envName: string, url: string, key: string): string | null {
  if (!url || !key) {
    return envName === 'staging'
      ? '[StockSmart Staging Guard] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in staging mode. Refusing to fall back to production.'
      : 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.';
  }
  if (envName === 'staging' && url.includes(PRODUCTION_SUPABASE_REF)) {
    return '[StockSmart Staging Guard] Staging mode cannot target the production Supabase project.';
  }
  return null;
}

function initSupabaseClient(): SupabaseClient {
  const validationError = validateSupabaseEnv(appEnv, supabaseUrl, supabaseKey);
  if (validationError) {
    console.error(validationError);
    // Return a Proxy that throws a descriptive error when any Supabase method is called,
    // instead of crashing the entire module graph at import time.
    return new Proxy({} as SupabaseClient, {
      get(_target, prop) {
        // Allow typeof checks and symbol access without throwing
        if (typeof prop === 'symbol' || prop === 'then') return undefined;
        throw new Error(validationError);
      },
    });
  }
  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });
}

export const supabase = initSupabaseClient();
