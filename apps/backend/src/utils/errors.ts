/**
 * @file utils/errors.ts
 * @description Custom error classes and error-handling utilities.
 */

import { StatusCodes } from 'http-status-codes';

/**
 * Base application error with HTTP status code support.
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number = StatusCodes.INTERNAL_SERVER_ERROR,
    isOperational = true
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends ApiError {
  public readonly errors: Array<{ field: string; message: string }>;

  constructor(errors: Array<{ field: string; message: string }>) {
    super('Validation failed', StatusCodes.UNPROCESSABLE_ENTITY);
    this.errors = errors;
  }
}

export class NotFoundError extends ApiError {
  constructor(resource: string) {
    super(`${resource} not found`, StatusCodes.NOT_FOUND);
  }
}

export class ConflictError extends ApiError {
  constructor(message: string) {
    super(message, StatusCodes.CONFLICT);
  }
}

export class PaymentError extends ApiError {
  public readonly paymentReference?: string;

  constructor(message: string, paymentReference?: string) {
    super(message, StatusCodes.PAYMENT_REQUIRED);
    this.paymentReference = paymentReference;
  }
}
