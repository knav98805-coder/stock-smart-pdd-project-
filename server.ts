import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import compression from 'compression';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

dotenv.config();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  const port = Number(process.env.PORT) || 3000;

  // Security: Enable Cross-Origin Resource Sharing
  app.use(cors({
    origin: process.env.APP_URL || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control']
  }));

  // Performance: Enable response compression for JSON endpoints and static files
  app.use(compression());
  app.use(express.json({ limit: '10mb' })); // Security: Limit JSON payload size

  // Healthcheck endpoint (excluded from rate limiter for probes and baseline load benchmarks)
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', architecture: 'supabase' });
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

  // Note: All mock data endpoints have been removed as part of Phase 3C.
  // The frontend will now communicate directly with Supabase, or through dedicated ML microservices.

  // ---------------------------------------------------------------------------
  // Vite integration for SPA serving
  // ---------------------------------------------------------------------------
  
  if (process.env.NODE_ENV === 'production') {
    const distPath = fs.existsSync(path.resolve(__dirname, 'dist'))
      ? path.resolve(__dirname, 'dist')
      : path.resolve(__dirname, '../dist/client');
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
}

startServer().catch(err => {
  console.error("Failed to start server", err);
});
