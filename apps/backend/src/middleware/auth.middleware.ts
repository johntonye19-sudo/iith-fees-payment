/**
 * @file middleware/auth.middleware.ts
 * @description JWT authentication and role-based authorization middleware.
 * Implements OWASP best practices for JWT validation.
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { StatusCodes } from 'http-status-codes';
import { env } from '../config/env';
import { redis } from '../config/redis';
import { UserRole, JwtPayload } from '@iith/shared';
import { logger } from '../utils/logger';
import { ApiError } from '../utils/errors';

// Extend Express Request to carry the authenticated user payload
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

/**
 * Verifies the Bearer JWT in the Authorization header.
 * Checks token validity, expiry, and revocation list (Redis blacklist).
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new ApiError('Authentication required', StatusCodes.UNAUTHORIZED);
    }

    const token = authHeader.slice(7); // Remove "Bearer " prefix

    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'iith-fees-api',
        audience: 'iith-fees-client',
      }) as JwtPayload;
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        throw new ApiError('Token expired', StatusCodes.UNAUTHORIZED);
      }
      if (err instanceof jwt.JsonWebTokenError) {
        throw new ApiError('Invalid token', StatusCodes.UNAUTHORIZED);
      }
      throw err;
    }

    // Check if token has been revoked (logged out)
    const isRevoked = await redis.get(`blacklist:${token}`);
    if (isRevoked) {
      throw new ApiError('Token has been revoked', StatusCodes.UNAUTHORIZED);
    }

    req.user = payload;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Authorization middleware factory.
 * Restricts access to users with specific roles.
 *
 * @example
 * router.get('/admin/users', authenticate, authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN), handler)
 */
export function authorize(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new ApiError('Authentication required', StatusCodes.UNAUTHORIZED));
    }

    if (!roles.includes(req.user.role as UserRole)) {
      logger.warn(
        { userId: req.user.sub, role: req.user.role, requiredRoles: roles, path: req.path },
        'Authorization denied'
      );
      return next(new ApiError('Insufficient permissions', StatusCodes.FORBIDDEN));
    }

    next();
  };
}

/**
 * Optional authentication — attaches user if token is present, but does not
 * reject unauthenticated requests. Used for public endpoints that show
 * extra data to authenticated users.
 */
export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      try {
        const payload = jwt.verify(token, env.JWT_SECRET, {
          algorithms: ['HS256'],
          issuer: 'iith-fees-api',
          audience: 'iith-fees-client',
        }) as JwtPayload;
        const isRevoked = await redis.get(`blacklist:${token}`);
        if (!isRevoked) {
          req.user = payload;
        }
      } catch {
        // Ignore invalid tokens in optional auth
      }
    }
    next();
  } catch (error) {
    next(error);
  }
}
