/**
 * @file routes/index.ts
 * @description Root API router — mounts all sub-routers under /api/v1.
 */

import { Router } from 'express';
import { authRouter } from './auth.routes';
import { studentRouter } from './student.routes';
import { feeRouter } from './fee.routes';
import { paymentRouter } from './payment.routes';
import { adminRouter } from './admin.routes';
import { webhookRouter } from './webhook.routes';
import { healthRouter } from './health.routes';

const router = Router();

router.use('/health', healthRouter);
router.use('/api/v1/auth', authRouter);
router.use('/api/v1/students', studentRouter);
router.use('/api/v1/fees', feeRouter);
router.use('/api/v1/payments', paymentRouter);
router.use('/api/v1/admin', adminRouter);
router.use('/api/v1/webhooks', webhookRouter);

export default router;
