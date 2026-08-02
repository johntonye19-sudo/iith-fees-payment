/**
 * @file routes/student.routes.ts
 */

import { Router } from 'express';
import { studentController } from '../controllers/student.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { UserRole } from '@iith/shared';

export const studentRouter = Router();

// Student self-service
studentRouter.get('/me', authenticate, authorize(UserRole.STUDENT), (req, res, next) =>
  studentController.getMyProfile(req, res, next)
);

studentRouter.get('/me/invoices', authenticate, authorize(UserRole.STUDENT), (req, res, next) =>
  studentController.getMyInvoices(req, res, next)
);

studentRouter.post('/me/invoices/generate', authenticate, authorize(UserRole.STUDENT), (req, res, next) =>
  studentController.generateMyInvoice(req, res, next)
);

// Admin access
studentRouter.get(
  '/',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.BURSARY),
  (req, res, next) => studentController.listStudents(req, res, next)
);

studentRouter.get(
  '/:id',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.BURSARY),
  (req, res, next) => studentController.getStudentById(req, res, next)
);
