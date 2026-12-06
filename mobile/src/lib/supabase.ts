import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const isStaging = process.env.EXPO_PUBLIC_APP_ENV === 'staging';
const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const rawAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

if (isStaging) {
  if (!rawUrl || !rawAnonKey) {
    throw new Error(
      '[StockSmart Mobile Staging Guard] EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are required in staging mode.'
    );
  }
  if (rawUrl.includes('dsshzxopmfxzzihhiopi')) {
    throw new Error(
      '[StockSmart Mobile Staging Guard] Staging build cannot target the production Supabase project.'
    );
  }
}

const supabaseUrl =
  rawUrl ||
  'https://dsshzxopmfxzzihhiopi.supabase.co';
const supabaseAnonKey =
  rawAnonKey ||
  'sb_publishable_nS_gWJnmUoR1XFs-yFUqcw_NSwwgsxd';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
