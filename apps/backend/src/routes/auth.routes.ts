/**
 * @file routes/auth.routes.ts
 */

import { Router, Request, Response, NextFunction } from 'express';
import {
  authController,
  registerValidation,
  loginValidation,
  refreshValidation,
} from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const authLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const authRouter = Router();

authRouter.post('/register', authLimiter, registerValidation, validate,
  (req: Request, res: Response, next: NextFunction) => authController.register(req, res, next)
);

authRouter.post('/login', authLimiter, loginValidation, validate,
  (req: Request, res: Response, next: NextFunction) => authController.login(req, res, next)
);

authRouter.post('/refresh', refreshValidation, validate,
  (req: Request, res: Response, next: NextFunction) => authController.refresh(req, res, next)
);

authRouter.post('/logout', authenticate,
  (req: Request, res: Response, next: NextFunction) => authController.logout(req, res, next)
);
