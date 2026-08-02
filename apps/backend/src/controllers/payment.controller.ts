/**
 * @file controllers/payment.controller.ts
 * @description Payment REST controller: initiate, verify, webhooks.
 */

import { Request, Response, NextFunction } from 'express';
import { body } from 'express-validator';
import { StatusCodes } from 'http-status-codes';
import { paymentService } from '../services/payment.service';
import { env } from '../config/env';
import type { ApiResponse, PaymentProvider } from '@iith/shared';

export class PaymentController {
  /**
   * POST /api/v1/payments/initiate
   */
  async initiatePayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { invoiceId, provider } = req.body as {
        invoiceId: string;
        provider: PaymentProvider;
      };

      const callbackUrl = `${env.FRONTEND_URL}/payment/callback?provider=${provider}`;

      const result = await paymentService.initiatePayment(
        invoiceId,
        provider,
        req.user!.sub,
        callbackUrl
      );

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Payment initialized. Redirect user to paymentUrl.',
        data: result,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/payments/verify/:reference
   */
  async verifyPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reference } = req.params;
      const { provider } = req.query as { provider: PaymentProvider };

      const success = await paymentService.verifyPayment(reference, provider);

      res.status(StatusCodes.OK).json({
        success: true,
        message: success ? 'Payment verified successfully' : 'Payment not confirmed',
        data: { verified: success },
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/webhooks/paystack
   */
  async paystackWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signature = req.headers['x-paystack-signature'] as string;
      await paymentService.processPaystackWebhook(req.body as Record<string, unknown>, signature);
      res.status(StatusCodes.OK).send('OK');
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/webhooks/flutterwave
   */
  async flutterwaveWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signature = req.headers['verif-hash'] as string;
      await paymentService.processFlutterwaveWebhook(req.body as Record<string, unknown>, signature);
      res.status(StatusCodes.OK).json({ status: 'success' });
    } catch (error) {
      next(error);
    }
  }
}

export const paymentController = new PaymentController();

export const initiatePaymentValidation = [
  body('invoiceId').isUUID().withMessage('Valid invoice ID required'),
  body('provider')
    .isIn(['paystack', 'flutterwave'])
    .withMessage('Provider must be paystack or flutterwave'),
];
