/**
 * @file config/database.ts
 * @description Knex database connection configuration.
 * Uses connection pooling, SSL support, and proper error handling.
 */

import Knex from 'knex';
import { env } from './env';
import { logger } from '../utils/logger';

const knex = Knex({
  client: 'pg',
  connection: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,
  },
  pool: {
    min: env.DB_POOL_MIN,
    max: env.DB_POOL_MAX,
    acquireTimeoutMillis: 30000,
    createTimeoutMillis: 30000,
    idleTimeoutMillis: 30000,
    reapIntervalMillis: 1000,
    createRetryIntervalMillis: 100,
    propagateCreateError: false,
  },
  // Use snake_case for all column names
  wrapIdentifier: (value, origImpl) => origImpl(value),
  // Convert snake_case DB columns to camelCase JS objects
  postProcessResponse: (result) => {
    if (Array.isArray(result)) {
      return result.map(toCamelCase);
    }
    return toCamelCase(result as Record<string, unknown>);
  },
  acquireConnectionTimeout: 60000,
  debug: env.NODE_ENV === 'development',
});

/**
 * Recursively converts an object's keys from snake_case to camelCase.
 */
function toCamelCase(obj: Record<string, unknown>): Record<string, unknown> {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(toCamelCase) as unknown as Record<string, unknown>;

  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [
      key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()),
      value !== null && typeof value === 'object' ? toCamelCase(value as Record<string, unknown>) : value,
    ])
  );
}

/**
 * Verify database connectivity on startup.
 */
export async function connectDatabase(): Promise<void> {
  try {
    await knex.raw('SELECT 1+1 AS result');
    logger.info('✅  PostgreSQL connected successfully');
  } catch (error) {
    logger.error({ error }, '❌  PostgreSQL connection failed');
    process.exit(1);
  }
}

/**
 * Gracefully close database connections.
 */
export async function disconnectDatabase(): Promise<void> {
  await knex.destroy();
  logger.info('PostgreSQL connection pool closed');
}

export default knex;
