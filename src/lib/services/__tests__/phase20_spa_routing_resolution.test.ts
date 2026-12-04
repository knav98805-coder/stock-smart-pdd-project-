import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import os from 'os';
import path from 'path';
import fs from 'fs';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { resolveDistPath, createApp, setupStaticOrVite } from '../../../../server';

function createFixtureDir(targetDir: string, assetName: string = 'test-asset.js') {
  const assetsDir = path.join(targetDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.writeFileSync(
    path.join(targetDir, 'index.html'),
    '<!doctype html><html><body><div id="root">StockSmart Test</div></body></html>'
  );
  fs.writeFileSync(path.join(assetsDir, assetName), 'console.log("asset");');
}

describe('Phase 20 SPA Routing & Production Static Resolution Tests', () => {
  let server: Server;
  let baseUrl: string;
  let tempRoot: string;
  let tempDistDir: string;

  beforeAll(async () => {
    // Isolate test static artifacts in a temporary directory so tests never depend on or mutate <repo_root>/dist
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'stocksmart-spa-test-'));
    tempDistDir = path.join(tempRoot, 'dist');
    createFixtureDir(tempDistDir);

    // Set NODE_ENV to production for static resolution
    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      const app = createApp();
      await setupStaticOrVite(app, { baseDir: tempRoot, cwd: tempRoot });

      await new Promise<void>((resolve) => {
        server = app.listen(0, '127.0.0.1', () => {
          const address = server.address() as AddressInfo;
          baseUrl = `http://127.0.0.1:${address.port}`;
          resolve();
        });
      });
    } finally {
      if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalNodeEnv;
      }
    }
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (tempRoot && fs.existsSync(tempRoot)) {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it('should resolve production frontend directory containing index.html and assets/', () => {
    const distPath = resolveDistPath(tempRoot, tempRoot);
    expect(distPath).toBe(tempDistDir);
    expect(fs.existsSync(path.join(distPath, 'index.html'))).toBe(true);
    expect(fs.existsSync(path.join(distPath, 'assets'))).toBe(true);
  });

  it('should resolve baseDir directly when running compiled server inside dist/', () => {
    const distPath = resolveDistPath(tempDistDir, tempRoot);
    expect(distPath).toBe(tempDistDir);
  });

  it('should resolve dist/client fallback layout when dist/index.html is absent', () => {
    const altRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'stocksmart-client-dist-'));
    const altClientDir = path.join(altRoot, 'dist', 'client');
    try {
      createFixtureDir(altClientDir);
      const distPath = resolveDistPath(altRoot, altRoot);
      expect(distPath).toBe(altClientDir);
    } finally {
      fs.rmSync(altRoot, { recursive: true, force: true });
    }
  });

  it('should throw descriptive startup error with deduplicated candidate paths when missing', () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stocksmart-missing-dist-'));
    try {
      let caughtError: Error | undefined;
      try {
        resolveDistPath(emptyDir, emptyDir);
      } catch (err) {
        caughtError = err as Error;
      }

      expect(caughtError).toBeInstanceOf(Error);
      expect(caughtError?.message).toMatch(/Could not find static frontend directory/);

      const checkedLines = caughtError?.message
        .split('\n')
        .filter((line) => line.startsWith('  - ')) ?? [];
      expect(checkedLines.length).toBe(new Set(checkedLines).size);
    } finally {
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  it('should reject candidate directories missing assets/ directory', () => {
    const partialDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stocksmart-partial-dist-'));
    try {
      const partialDist = path.join(partialDir, 'dist');
      fs.mkdirSync(partialDist, { recursive: true });
      fs.writeFileSync(path.join(partialDist, 'index.html'), '<!doctype html>');
      fs.writeFileSync(path.join(partialDist, 'assets'), 'not-a-directory');

      expect(() => resolveDistPath(partialDir, partialDir)).toThrowError(
        /Could not find static frontend directory/
      );
    } finally {
      fs.rmSync(partialDir, { recursive: true, force: true });
    }
  });

  it('should support configurable FRONTEND_DIST_DIR when valid', () => {
    const customRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'stocksmart-custom-dist-'));
    const customBuild = path.join(customRoot, 'custom-public');
    const prevDistEnv = process.env.FRONTEND_DIST_DIR;
    try {
      createFixtureDir(customBuild, 'custom.js');
      process.env.FRONTEND_DIST_DIR = customBuild;
      expect(resolveDistPath(customRoot, customRoot)).toBe(customBuild);
    } finally {
      if (prevDistEnv === undefined) {
        delete process.env.FRONTEND_DIST_DIR;
      } else {
        process.env.FRONTEND_DIST_DIR = prevDistEnv;
      }
      fs.rmSync(customRoot, { recursive: true, force: true });
    }
  });

  it('should serve /api/health with HTTP 200 and Supabase architecture payload', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    // Verify Helmet security headers
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBeTruthy();
    const json = await res.json();
    expect(json.status).toBe('ok');
    expect(json.architecture).toBe('supabase');
  });

  it('should serve /api/ready with JSON readiness status', async () => {
    const res = await fetch(`${baseUrl}/api/ready`);
    expect([200, 503]).toContain(res.status);
    expect(res.headers.get('content-type')).toContain('application/json');
    const json = await res.json();
    expect(typeof json.ready).toBe('boolean');
  });

  it('should serve React Router SPA index.html with HTTP 200 for /marketplace', async () => {
    const res = await fetch(`${baseUrl}/marketplace`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const html = await res.text();
    expect(html).toContain('<!doctype html>');
  });

  it('should return JSON HTTP 404 for non-existent API routes without falling through to SPA HTML', async () => {
    for (const apiPath of ['/api/unknown-nonexistent-endpoint', '/api']) {
      const res = await fetch(`${baseUrl}${apiPath}`);
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toContain('application/json');
      const raw = await res.text();
      expect(raw).not.toContain('<!doctype html>');
      const json = JSON.parse(raw);
      expect(json.error).toBe('API endpoint not found');
    }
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
    const distPath = resolveDistPath(tempRoot, tempRoot);
    const assetsDir = path.join(distPath, 'assets');
    const files = fs.readdirSync(assetsDir);
    expect(files.length).toBeGreaterThan(0);

    const assetFile = files[0];
    const res = await fetch(`${baseUrl}/assets/${assetFile}`);
    expect(res.status).toBe(200);
  });
});
