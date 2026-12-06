import { describe, it, expect } from 'vitest';
import { validateSupabaseEnv } from '../../supabase/client';

describe('Phase 26 Staging Environment Isolation & Safety', () => {
  it('rejects missing credentials in staging mode without falling back to production', () => {
    const err = validateSupabaseEnv('staging', '', '');
    expect(err).toContain('[StockSmart Staging Guard]');
    expect(err).toContain('Refusing to fall back to production');
  });

  it('rejects production Supabase URL when running in staging mode', () => {
    const err = validateSupabaseEnv(
      'staging',
      'https://dsshzxopmfxzzihhiopi.supabase.co',
      'some-anon-key'
    );
    expect(err).toContain('[StockSmart Staging Guard]');
    expect(err).toContain('cannot target the production Supabase project');
  });

  it('accepts a dedicated non-production Supabase URL and anon key in staging mode', () => {
    const err = validateSupabaseEnv(
      'staging',
      'https://staging-example-ref.supabase.co',
      'staging-anon-key'
    );
    expect(err).toBeNull();
  });
});
