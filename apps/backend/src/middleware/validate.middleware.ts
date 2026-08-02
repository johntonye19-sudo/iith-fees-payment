/**
 * @file middleware/validate.middleware.ts
 * @description Request validation middleware using express-validator.
 * Collects all validation errors and throws a single ValidationError.
 */

import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { ValidationError } from '../utils/errors';

/**
 * Run after express-validator chains to collect and throw validation errors.
 */
export function validate(req: Request, _res: Response, next: NextFunction): void {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((err) => ({
      field: err.type === 'field' ? (err as { path: string }).path : 'unknown',
      message: err.msg as string,
    }));
    return next(new ValidationError(formattedErrors));
  }
  next();
}
