/**
 * @file routes/webhook.routes.ts
 * @description Webhook endpoints for Paystack and Flutterwave.
 * IMPORTANT: These routes must NOT be behind auth middleware.
 * They use their own HMAC verification internally.
 */

import { Router } from 'express';
import { paymentController } from '../controllers/payment.controller';

export const webhookRouter = Router();

// Paystack webhook
webhookRouter.post('/paystack', (req, res, next) =>
  paymentController.paystackWebhook(req, res, next)
);

// Flutterwave webhook
webhookRouter.post('/flutterwave', (req, res, next) =>
  paymentController.flutterwaveWebhook(req, res, next)
);
