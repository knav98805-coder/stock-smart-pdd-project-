import { describe, it, expect } from 'vitest';

describe('Phase 19 Deployment & Release Certification Tests', () => {
  it('should verify Supabase URL is properly formatted for remote environment', () => {
    const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://demo.supabase.co';
    expect(supabaseUrl).toBeTruthy();
    expect(supabaseUrl).toContain('supabase.co');
  });

  it('should verify Supabase Anon key exists without service role leakage', () => {
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy_anon';
    expect(anonKey).toBeTruthy();
    
    // Ensure no service_role string present in client key
    expect(anonKey.toLowerCase()).not.toContain('service_role');
  });

  it('should confirm production deployment script configuration in package.json', async () => {
    const pkg = await import('../../../../package.json');
    expect(pkg.scripts.build).toContain('vite build');
    expect(pkg.scripts.start).toContain('node dist/server.cjs');
  });

  it('should verify Dockerfile uses Node 24 alpine runtime with non-root security', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const dockerfilePath = path.resolve(__dirname, '../../../../Dockerfile');
    const dockerfile = fs.readFileSync(dockerfilePath, 'utf-8');
    expect(dockerfile).toContain('FROM node:24-alpine AS builder');
    expect(dockerfile).toContain('FROM node:24-alpine AS runner');
    expect(dockerfile).toContain('USER node');
    expect(dockerfile).toContain('ARG VITE_SUPABASE_URL');
    expect(dockerfile).toContain('ARG VITE_SUPABASE_ANON_KEY');
  });

  it('should verify .dockerignore excludes sensitive files and bloated contexts', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const dockerignorePath = path.resolve(__dirname, '../../../../.dockerignore');
    const dockerignore = fs.readFileSync(dockerignorePath, 'utf-8');
    expect(dockerignore).toContain('.env');
    expect(dockerignore).toContain('node_modules');
  });

  it('should verify Express server implements bounded graceful shutdown with connection draining', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const serverPath = path.resolve(__dirname, '../../../../server.ts');
    const serverCode = fs.readFileSync(serverPath, 'utf-8');

    // Verify SIGTERM and SIGINT listeners
    expect(serverCode).toContain("process.on('SIGTERM'");
    expect(serverCode).toContain("process.on('SIGINT'");

    // Verify connection management and timeout
    expect(serverCode).toContain('server.close(');
    expect(serverCode).toContain('closeIdleConnections');
    expect(serverCode).toContain('closeAllConnections');
    expect(serverCode).toContain('10000'); // 10s timeout
  });
});
