/**
 * @file routes/health.routes.ts
 * @description Health check endpoint for load balancers and monitoring.
 */

import { Router } from 'express';
import { StatusCodes } from 'http-status-codes';
import db from '../config/database';
import { redis } from '../config/redis';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const checks: Record<string, 'ok' | 'error'> = {};

  // Check PostgreSQL
  try {
    await db.raw('SELECT 1');
    checks.database = 'ok';
  } catch {
    checks.database = 'error';
  }

  // Check Redis
  try {
    await redis.ping();
    checks.redis = 'ok';
  } catch {
    checks.redis = 'error';
  }

  const isHealthy = Object.values(checks).every((v) => v === 'ok');

  res.status(isHealthy ? StatusCodes.OK : StatusCodes.SERVICE_UNAVAILABLE).json({
    status: isHealthy ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    service: 'iith-fees-api',
    version: process.env.npm_package_version || '1.0.0',
    checks,
  });
});

// Liveness probe (just returns 200 if process is alive)
healthRouter.get('/live', (_req, res) => {
  res.status(StatusCodes.OK).json({ status: 'alive' });
});

// Readiness probe (checks dependencies)
healthRouter.get('/ready', async (_req, res) => {
  try {
    await Promise.all([db.raw('SELECT 1'), redis.ping()]);
    res.status(StatusCodes.OK).json({ status: 'ready' });
  } catch {
    res.status(StatusCodes.SERVICE_UNAVAILABLE).json({ status: 'not ready' });
  }
});
