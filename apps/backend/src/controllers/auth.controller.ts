/**
 * @file controllers/auth.controller.ts
 * @description Auth REST controller: login, register, refresh, logout.
 */

import { Request, Response, NextFunction } from 'express';
import { body } from 'express-validator';
import { StatusCodes } from 'http-status-codes';
import { authService } from '../services/auth.service';
import type { ApiResponse } from '@iith/shared';

export class AuthController {
  /**
   * POST /api/v1/auth/register
   */
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password, firstName, lastName, phone } = req.body as {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
        phone: string;
      };

      const result = await authService.register({ email, password, firstName, lastName, phone });

      res.status(StatusCodes.CREATED).json({
        success: true,
        message: 'Account created successfully. Please check your email to verify your account.',
        data: { userId: result.userId },
      } satisfies ApiResponse<{ userId: string }>);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/login
   */
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body as { email: string; password: string };

      const result = await authService.login(email, password, {
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      });

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Login successful',
        data: result,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/refresh
   */
  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body as { refreshToken: string };

      const tokens = await authService.refreshToken(refreshToken, {
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      });

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Token refreshed',
        data: tokens,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/logout
   */
  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = req.headers.authorization!.slice(7);
      await authService.logout(token, req.user!.sub);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Logged out successfully',
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();

// ── Validation Rules ──────────────────────────────────────────────────────────
export const registerValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
    .withMessage('Password must be 8+ chars with uppercase, lowercase, number, and special character'),
  body('firstName').trim().isLength({ min: 2, max: 100 }).withMessage('First name required (2-100 chars)'),
  body('lastName').trim().isLength({ min: 2, max: 100 }).withMessage('Last name required (2-100 chars)'),
  body('phone')
    .matches(/^\+?[0-9]{10,15}$/)
    .withMessage('Valid phone number required'),
];

export const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
];

export const refreshValidation = [
  body('refreshToken').notEmpty().withMessage('Refresh token required'),
];
