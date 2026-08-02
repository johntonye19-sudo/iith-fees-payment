/**
 * @file services/auth.service.ts
 * @description Authentication service: registration, login, token management.
 * Security measures:
 *  - bcrypt password hashing (12 rounds)
 *  - JWT access tokens (15 min) + refresh tokens (7 days)
 *  - Token rotation on refresh
 *  - Account lockout after failed attempts
 *  - Refresh token family invalidation on reuse (detect theft)
 */

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { StatusCodes } from 'http-status-codes';
import { env } from '../config/env';
import db from '../config/database';
import { redis } from '../config/redis';
import { ApiError, ConflictError } from '../utils/errors';
import { logger } from '../utils/logger';
import type { AuthTokens, JwtPayload, UserRole } from '@iith/shared';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MINUTES = 30;

export class AuthService {
  /**
   * Register a new student account.
   */
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
  }): Promise<{ userId: string }> {
    // Check if email already exists
    const existing = await db('users').where({ email: data.email.toLowerCase() }).first();
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(data.password, env.BCRYPT_ROUNDS);
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const [user] = await db('users')
      .insert({
        email: data.email.toLowerCase().trim(),
        password_hash: passwordHash,
        role: 'student',
        is_email_verified: false,
        is_active: true,
        email_verification_token: crypto
          .createHash('sha256')
          .update(verificationToken)
          .digest('hex'),
        email_verification_token_expires_at: verificationExpiry,
      })
      .returning('id');

    logger.info({ userId: (user as { id: string }).id }, 'New student account registered');

    // TODO: Send verification email via EmailService

    return { userId: (user as { id: string }).id };
  }

  /**
   * Authenticate a user and issue access + refresh tokens.
   */
  async login(
    email: string,
    password: string,
    meta: { userAgent?: string; ipAddress?: string } = {}
  ): Promise<{
    user: { id: string; email: string; role: string; isEmailVerified: boolean };
    tokens: AuthTokens;
  }> {
    const user = await db('users')
      .where({ email: email.toLowerCase().trim() })
      .select(
        'id', 'email', 'password_hash', 'role', 'is_email_verified',
        'is_active', 'failed_login_attempts', 'locked_until'
      )
      .first() as {
        id: string;
        email: string;
        passwordHash: string;
        role: string;
        isEmailVerified: boolean;
        isActive: boolean;
        failedLoginAttempts: number;
        lockedUntil: string | null;
      } | undefined;

    if (!user) {
      // Constant-time response to prevent user enumeration
      await bcrypt.compare(password, '$2a$12$fakehashforfakeuser.fakedata');
      throw new ApiError('Invalid email or password', StatusCodes.UNAUTHORIZED);
    }

    // Check account lockout
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      const minutesLeft = Math.ceil(
        (new Date(user.lockedUntil).getTime() - Date.now()) / 60000
      );
      throw new ApiError(
        `Account locked. Try again in ${minutesLeft} minute(s)`,
        StatusCodes.TOO_MANY_REQUESTS
      );
    }

    if (!user.isActive) {
      throw new ApiError('Account is deactivated. Contact support@iithyenagoa.edu.ng', StatusCodes.FORBIDDEN);
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);

    if (!passwordValid) {
      const newAttempts = (user.failedLoginAttempts || 0) + 1;
      const updateData: Record<string, unknown> = { failed_login_attempts: newAttempts };

      if (newAttempts >= MAX_FAILED_ATTEMPTS) {
        updateData.locked_until = new Date(Date.now() + LOCKOUT_DURATION_MINUTES * 60 * 1000);
        logger.warn({ userId: user.id, email }, 'Account locked after failed attempts');
      }

      await db('users').where({ id: user.id }).update(updateData);
      throw new ApiError('Invalid email or password', StatusCodes.UNAUTHORIZED);
    }

    // Reset failed attempts on success
    await db('users').where({ id: user.id }).update({
      failed_login_attempts: 0,
      locked_until: null,
      last_login_at: new Date(),
    });

    const tokens = await this.generateTokenPair(
      user.id,
      user.email,
      user.role as UserRole,
      meta
    );

    logger.info({ userId: user.id, role: user.role }, 'User logged in');

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
      },
      tokens,
    };
  }

  /**
   * Refresh access token using a valid refresh token.
   * Implements token rotation — old refresh token is revoked, new one issued.
   */
  async refreshToken(
    refreshToken: string,
    meta: { userAgent?: string; ipAddress?: string } = {}
  ): Promise<AuthTokens> {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    const storedToken = await db('refresh_tokens')
      .where({ token_hash: tokenHash })
      .join('users', 'refresh_tokens.user_id', 'users.id')
      .select(
        'refresh_tokens.id',
        'refresh_tokens.user_id',
        'refresh_tokens.expires_at',
        'refresh_tokens.is_revoked',
        'users.email',
        'users.role',
        'users.is_active'
      )
      .first() as {
        id: string;
        userId: string;
        expiresAt: string;
        isRevoked: boolean;
        email: string;
        role: string;
        isActive: boolean;
      } | undefined;

    if (!storedToken) {
      throw new ApiError('Invalid refresh token', StatusCodes.UNAUTHORIZED);
    }

    // Detect token reuse attack — revoke entire family if already revoked
    if (storedToken.isRevoked) {
      await db('refresh_tokens').where({ user_id: storedToken.userId }).update({ is_revoked: true });
      logger.warn({ userId: storedToken.userId }, 'Refresh token reuse detected — all tokens revoked');
      throw new ApiError('Invalid refresh token', StatusCodes.UNAUTHORIZED);
    }

    if (new Date(storedToken.expiresAt) < new Date()) {
      throw new ApiError('Refresh token expired', StatusCodes.UNAUTHORIZED);
    }

    if (!storedToken.isActive) {
      throw new ApiError('Account is deactivated', StatusCodes.FORBIDDEN);
    }

    // Revoke old refresh token
    await db('refresh_tokens').where({ id: storedToken.id }).update({ is_revoked: true });

    // Issue new token pair
    return this.generateTokenPair(storedToken.userId, storedToken.email, storedToken.role as UserRole, meta);
  }

  /**
   * Revoke access token (add to blacklist) and revoke all refresh tokens.
   */
  async logout(accessToken: string, userId: string): Promise<void> {
    // Decode token to get expiry (for blacklist TTL)
    try {
      const decoded = jwt.decode(accessToken) as { exp?: number } | null;
      if (decoded?.exp) {
        const ttl = decoded.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) {
          await redis.set(`blacklist:${accessToken}`, '1', 'EX', ttl);
        }
      }
    } catch {
      // If decoding fails, still proceed with logout
    }

    // Revoke all refresh tokens for this user
    await db('refresh_tokens').where({ user_id: userId }).update({ is_revoked: true });

    logger.info({ userId }, 'User logged out');
  }

  /**
   * Generate a signed access token and persist a hashed refresh token.
   */
  private async generateTokenPair(
    userId: string,
    email: string,
    role: UserRole,
    meta: { userAgent?: string; ipAddress?: string }
  ): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: userId, email, role };

    const accessToken = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
      algorithm: 'HS256',
      issuer: 'iith-fees-api',
      audience: 'iith-fees-client',
    });

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await db('refresh_tokens').insert({
      user_id: userId,
      token_hash: refreshTokenHash,
      expires_at: refreshExpiresAt,
      user_agent: meta.userAgent?.slice(0, 500),
      ip_address: meta.ipAddress,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 900, // 15 minutes in seconds
    };
  }
}

export const authService = new AuthService();
