/**
 * @file app.ts
 * @description Express application factory.
 * Separates app creation from server startup for testability.
 */

import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { logger } from './utils/logger';
import router from './routes';
import { notFoundHandler, globalErrorHandler } from './middleware/error.middleware';

export function createApp(): Application {
  const app = express();

  // ── Trust proxy (needed behind Nginx / load balancer) ────────────────────
  app.set('trust proxy', 1);

  // ── Security headers (Helmet) ────────────────────────────────────────────
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
      crossOriginEmbedderPolicy: false, // Required for payment gateway iframes
    })
  );

  // ── CORS ─────────────────────────────────────────────────────────────────
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, Postman)
        if (!origin) return callback(null, true);
        if (env.ALLOWED_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        callback(new Error(`CORS: origin ${origin} not allowed`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  // ── Body Parsing ──────────────────────────────────────────────────────────
  // Raw body needed for webhook HMAC verification — must be before json()
  app.use(
    '/api/v1/webhooks',
    express.raw({ type: 'application/json' }),
    (req, _res, next) => {
      // Parse raw body to JSON but keep original for HMAC verification
      if (req.body instanceof Buffer) {
        try {
          req.body = JSON.parse(req.body.toString('utf8')) as Record<string, unknown>;
        } catch {
          req.body = {};
        }
      }
      next();
    }
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // ── Compression ───────────────────────────────────────────────────────────
  app.use(compression());

  // ── HTTP Request Logging ──────────────────────────────────────────────────
  if (env.NODE_ENV !== 'test') {
    app.use(
      morgan('combined', {
        stream: { write: (msg) => logger.info(msg.trim()) },
        skip: (req) => req.url === '/health', // Skip health check noise
      })
    );
  }

  // ── Global Rate Limiting ──────────────────────────────────────────────────
  app.use(
    '/api/',
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX_REQUESTS,
      message: { success: false, message: 'Too many requests. Please slow down.' },
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => req.path.startsWith('/health'),
    })
  );

  // ── Routes ────────────────────────────────────────────────────────────────
  app.use(router);

  // ── 404 Handler ───────────────────────────────────────────────────────────
  app.use(notFoundHandler);

  // ── Global Error Handler ──────────────────────────────────────────────────
  app.use(globalErrorHandler);

  return app;
}
