/**
 * @file middleware/error.middleware.ts
 * @description Global Express error handler.
 * Normalises all errors to a consistent JSON structure.
 * Never leaks stack traces or internals in production.
 */

import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { ApiError, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import type { ApiResponse } from '@iith/shared';

/**
 * 404 handler — placed after all routes.
 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(StatusCodes.NOT_FOUND).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`,
  } satisfies ApiResponse);
}

/**
 * Global error handler — placed after notFoundHandler.
 * Must have 4 parameters for Express to treat it as an error handler.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function globalErrorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isProd = process.env.NODE_ENV === 'production';

  // Log all errors with Pino structured logging
  if (err instanceof ApiError && err.isOperational) {
    logger.warn({ err, path: req.path, method: req.method }, err.message);
  } else {
    logger.error({ err, path: req.path, method: req.method }, 'Unexpected error');
  }

  // Handle validation errors
  if (err instanceof ValidationError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors,
    } satisfies ApiResponse);
    return;
  }

  // Handle known operational errors
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    } satisfies ApiResponse);
    return;
  }

  // Handle Knex/PostgreSQL unique constraint violations
  if ((err as NodeJS.ErrnoException).code === '23505') {
    res.status(StatusCodes.CONFLICT).json({
      success: false,
      message: 'A record with these details already exists',
    } satisfies ApiResponse);
    return;
  }

  // Handle unknown errors — never expose internals in production
  res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
    success: false,
    message: isProd ? 'An internal server error occurred' : (err.message || 'Unknown error'),
    ...(isProd ? {} : { stack: err.stack }),
  } satisfies ApiResponse);
}
