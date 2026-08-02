/**
 * @file routes/payment.routes.ts
 */

import { Router, Request, Response, NextFunction } from 'express';
import { paymentController, initiatePaymentValidation } from '../controllers/payment.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { UserRole } from '@iith/shared';

export const paymentRouter = Router();

paymentRouter.post(
  '/initiate',
  authenticate,
  authorize(UserRole.STUDENT),
  initiatePaymentValidation,
  validate,
  (req: Request, res: Response, next: NextFunction) =>
    paymentController.initiatePayment(req, res, next)
);

paymentRouter.get(
  '/verify/:reference',
  authenticate,
  (req: Request, res: Response, next: NextFunction) =>
    paymentController.verifyPayment(req, res, next)
);
