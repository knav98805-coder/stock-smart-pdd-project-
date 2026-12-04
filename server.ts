import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

dotenv.config();

function isValidDistDir(dirPath: string): boolean {
  try {
    return (
      fs.statSync(path.resolve(dirPath, 'index.html')).isFile() &&
      fs.statSync(path.resolve(dirPath, 'assets')).isDirectory()
    );
  } catch {
    return false;
  }
}

/**
 * Resolves the static frontend build directory containing index.html and assets/.
 * Handles both development/unbundled layouts and production bundled layouts inside Docker.
 */
export function resolveDistPath(baseDir: string = __dirname, cwd: string = process.cwd()): string {
  const normalizedBaseDir = path.resolve(baseDir);
  const normalizedCwd = path.resolve(cwd);
  const configuredDistDir = process.env.FRONTEND_DIST_DIR?.trim();

  const candidatePaths = Array.from(
    new Set([
      ...(configuredDistDir ? [path.resolve(normalizedCwd, configuredDistDir)] : []),
      // 1. Subdirectory 'dist' relative to baseDir (when server.ts is in project root)
      path.resolve(normalizedBaseDir, 'dist'),
      // 2. Subdirectory 'dist' relative to cwd (when running from project root: /app/dist)
      path.resolve(normalizedCwd, 'dist'),
      // 3. baseDir itself (when server.cjs is executing directly inside dist/: /app/dist)
      normalizedBaseDir,
      // 4. Subdirectory 'dist/client' or 'client' (alternative frontend build layout)
      path.resolve(normalizedCwd, 'dist/client'),
      path.resolve(normalizedBaseDir, 'client'),
    ])
  );

  for (const candidate of candidatePaths) {
    if (isValidDistDir(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `[Production Boot Error] Could not find static frontend directory containing 'index.html' and 'assets/'. ` +
    `Checked candidate paths:\n  - ${candidatePaths.join('\n  - ')}`
  );
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  // Security: Hardened HTTP response headers
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  }));

  // Security: Enable Cross-Origin Resource Sharing
  app.use(cors({
    origin: process.env.APP_URL || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control']
  }));

  // Performance: Enable response compression for JSON endpoints and static files
  app.use(compression());
  app.use(express.json({ limit: '10mb' })); // Security: Limit JSON payload size

  // Healthcheck endpoint (excluded from rate limiter for probes and baseline load benchmarks)
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', architecture: 'supabase' });
  });

  // Readiness endpoint checking runtime Supabase environment configuration
  app.get('/api/ready', (req, res) => {
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const isConfigured = Boolean(supabaseUrl && supabaseAnonKey);

    if (isConfigured) {
      return res.status(200).json({
        ready: true,
        databaseConfigured: true,
        architecture: 'supabase',
        timestamp: new Date().toISOString()
      });
    }
    return res.status(503).json({
      ready: false,
      databaseConfigured: false,
      architecture: 'supabase',
      error: 'Missing required Supabase environment configuration.',
      timestamp: new Date().toISOString()
    });
  });

  // Security: Rate limiting to prevent brute-force and DDoS on API business routes
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // Limit each IP to 200 requests per windowMs
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false, default: true },
    message: { error: 'Too many requests, please try again later.' }
  });

  // Apply rate limiter specifically to API business routes
  app.use('/api/', apiLimiter);

  // 404 handler for unmatched API routes (guarantees API requests never fall through to SPA HTML)
  app.all(['/api', '/api/*'], (req, res) => {
    res.status(404).json({ error: 'API endpoint not found', path: req.originalUrl });
  });

  return app;
}

export interface StaticSetupOptions {
  baseDir?: string;
  cwd?: string;
}

export async function setupStaticOrVite(
  app: express.Express,
  options?: StaticSetupOptions
) {
  if (process.env.NODE_ENV === 'production') {
    const distPath = resolveDistPath(options?.baseDir, options?.cwd);
    console.log(`[Production] Serving static frontend from: ${distPath}`);
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (e) {
      console.warn("Vite not found, running in API-only mode");
    }
  }
}

export async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT) || 3000;

  await setupStaticOrVite(app);

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[Phase 3] Server running on port ${port} - Mock data removed`);
  });

  // Graceful shutdown handling for container orchestrators (Render / Cloud Run)
  let isShuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[Lifecycle] Received ${signal}. Initiating graceful shutdown...`);

    // Stop accepting new connections
    server.close((err) => {
      if (err) {
        console.error('[Lifecycle] Error closing HTTP server:', err);
        process.exit(1);
      }
      console.log('[Lifecycle] All HTTP connections closed. Process terminating safely.');
      process.exit(0);
    });

    // Close idle keep-alive connections immediately so they don't delay shutdown,
    // while permitting active in-flight requests to complete.
    if (typeof server.closeIdleConnections === 'function') {
      server.closeIdleConnections();
    }

    // Enforce bounded shutdown period (10 seconds)
    const forceExitTimeout = setTimeout(() => {
      console.warn('[Lifecycle] Graceful shutdown timeout (10s) reached. Forcing connection termination.');
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
      process.exit(1);
    }, 10000);

    if (forceExitTimeout.unref) {
      forceExitTimeout.unref();
    }
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  return server;
}

if (process.env.NODE_ENV !== 'test') {
  startServer().catch(err => {
    console.error("Failed to start server", err);
    process.exit(1);
  });
}
