import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'path';
import fs from 'fs';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { resolveDistPath, createApp, setupStaticOrVite } from '../../../../server';

describe('Phase 20 SPA Routing & Production Static Resolution Tests', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    // Ensure NODE_ENV is set to production for static resolution
    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const app = createApp();
    await setupStaticOrVite(app);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });

    process.env.NODE_ENV = originalNodeEnv;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('should resolve production frontend directory containing index.html and assets/', () => {
    const distPath = resolveDistPath();
    expect(distPath).toBeTruthy();
    expect(fs.existsSync(path.resolve(distPath, 'index.html'))).toBe(true);
    expect(fs.existsSync(path.resolve(distPath, 'assets'))).toBe(true);
  });

  it('should throw descriptive startup error if index.html is missing in candidates', () => {
    const fakeDir = path.resolve('non_existent_folder_xyz_123');
    expect(() => resolveDistPath(fakeDir, fakeDir)).toThrowError(/Could not find static frontend directory/);
  });

  it('should serve /api/health with HTTP 200 and Supabase architecture payload', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('ok');
    expect(json.architecture).toBe('supabase');
  });

  it('should return JSON HTTP 404 for non-existent API routes without falling through to SPA HTML', async () => {
    const res = await fetch(`${baseUrl}/api/unknown-nonexistent-endpoint`);
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error).toBe('API endpoint not found');
  });

  it('should serve React Router SPA index.html with HTTP 200 for /dashboard', async () => {
    const res = await fetch(`${baseUrl}/dashboard`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const html = await res.text();
    expect(html).toContain('<!doctype html>');
  });

  it('should serve root / with HTTP 200 index.html', async () => {
    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const html = await res.text();
    expect(html).toContain('<!doctype html>');
  });

  it('should serve production static assets with HTTP 200', async () => {
    const distPath = resolveDistPath();
    const assetsDir = path.resolve(distPath, 'assets');
    const files = fs.readdirSync(assetsDir);
    expect(files.length).toBeGreaterThan(0);

    const assetFile = files[0];
    const res = await fetch(`${baseUrl}/assets/${assetFile}`);
    expect(res.status).toBe(200);
  });
});
