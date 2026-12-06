import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { createApp } from '../../../../server';

function getJson(url: string): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode ?? 0, body: JSON.parse(raw) });
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

describe('API Readiness (/api/ready) Integration Tests', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  it('should return HTTP 503 when Supabase environment variables are missing', async () => {
    const saved = {
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
      SUPABASE_URL: process.env.SUPABASE_URL,
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
    };

    process.env.VITE_SUPABASE_URL = '';
    process.env.VITE_SUPABASE_ANON_KEY = '';
    process.env.SUPABASE_URL = '';
    process.env.SUPABASE_ANON_KEY = '';

    try {
      const res = await getJson(`${baseUrl}/api/ready`);
      expect(res.status).toBe(503);
      expect(res.body.ready).toBe(false);
      expect(res.body.databaseConfigured).toBe(false);
      expect(res.body.architecture).toBe('supabase');
      expect(String(res.body.error)).toContain('Missing required Supabase environment configuration');
    } finally {
      Object.entries(saved).forEach(([k, v]) => {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      });
    }
  });

  it('should return HTTP 200 when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured', async () => {
    const saved = {
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
    };

    process.env.VITE_SUPABASE_URL = 'https://placeholder.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder';

    try {
      const res = await getJson(`${baseUrl}/api/ready`);
      expect(res.status).toBe(200);
      expect(res.body.ready).toBe(true);
      expect(res.body.databaseConfigured).toBe(true);
      expect(res.body.architecture).toBe('supabase');
    } finally {
      Object.entries(saved).forEach(([k, v]) => {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      });
    }
  });
});
