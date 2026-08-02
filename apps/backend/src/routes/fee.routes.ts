/**
 * @file routes/fee.routes.ts
 */

import { Router, Request, Response, NextFunction } from 'express';
import { body, query } from 'express-validator';
import { StatusCodes } from 'http-status-codes';
import { feeService } from '../services/fee.service';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { UserRole } from '@iith/shared';
import type { ApiResponse } from '@iith/shared';

export const feeRouter = Router();

// Public: list active fee structures (students can view before paying)
feeRouter.get(
  '/',
  [
    query('programmeId').optional().isUUID(),
    query('academicSession').optional().matches(/^\d{4}\/\d{4}$/),
    query('semester').optional().isIn(['first', 'second']),
    query('yearOfStudy').optional().isInt({ min: 1, max: 2 }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await feeService.getFeeStructures({
        programmeId: req.query.programmeId as string | undefined,
        academicSession: req.query.academicSession as string | undefined,
        semester: req.query.semester as string | undefined,
        yearOfStudy: req.query.yearOfStudy ? Number(req.query.yearOfStudy) : undefined,
        isActive: true,
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 20,
      });
      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Fee structures retrieved',
        ...result,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }
);

feeRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const fee = await feeService.getFeeStructureById(req.params.id);
    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Fee structure retrieved',
      data: fee,
    } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

// Admin: create fee structure
feeRouter.post(
  '/',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.BURSARY),
  [
    body('programmeId').isUUID(),
    body('academicSession').matches(/^\d{4}\/\d{4}$/).withMessage('Session format: YYYY/YYYY'),
    body('semester').isIn(['first', 'second']),
    body('yearOfStudy').isInt({ min: 1, max: 2 }),
    body('category').isIn([
      'tuition', 'application', 'acceptance', 'registration', 'examination',
      'library', 'laboratory', 'sport', 'student_union', 'medical',
      'development', 'identity_card', 'siwes', 'project', 'other',
    ]),
    body('description').trim().isLength({ min: 3, max: 500 }),
    body('amountNgn').isFloat({ min: 0.01 }).withMessage('Amount must be positive'),
    body('isMandatory').isBoolean(),
  ],
  validate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const fee = await feeService.createFeeStructure(
        req.body as Parameters<typeof feeService.createFeeStructure>[0],
        req.user!.sub
      );
      res.status(StatusCodes.CREATED).json({
        success: true,
        message: 'Fee structure created',
        data: fee,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }
);

// Admin: update fee structure
feeRouter.patch(
  '/:id',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.BURSARY),
  [
    body('description').optional().trim().isLength({ min: 3, max: 500 }),
    body('amountNgn').optional().isFloat({ min: 0.01 }),
    body('isMandatory').optional().isBoolean(),
    body('isActive').optional().isBoolean(),
  ],
  validate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const fee = await feeService.updateFeeStructure(req.params.id, req.body as Parameters<typeof feeService.updateFeeStructure>[1], req.user!.sub);
      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Fee structure updated',
        data: fee,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }
);
