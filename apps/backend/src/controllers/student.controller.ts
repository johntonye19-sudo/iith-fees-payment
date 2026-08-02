/**
 * @file controllers/student.controller.ts
 * @description Student profile management.
 */

import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import db from '../config/database';
import { NotFoundError, ApiError } from '../utils/errors';
import { invoiceService } from '../services/invoice.service';
import type { ApiResponse } from '@iith/shared';

export class StudentController {
  /**
   * GET /api/v1/students/me
   * Get authenticated student's profile.
   */
  async getMyProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const student = await db('students')
        .join('users', 'students.user_id', 'users.id')
        .join('programmes', 'students.programme_id', 'programmes.id')
        .join('schools', 'programmes.school_id', 'schools.id')
        .where('students.user_id', req.user!.sub)
        .select(
          'students.*',
          'users.email',
          'users.is_email_verified',
          'programmes.name as programme_name',
          'programmes.level as programme_level',
          'schools.name as school_name'
        )
        .first();

      if (!student) {
        throw new ApiError('Student profile not found. Please contact the Registry.', StatusCodes.NOT_FOUND);
      }

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Profile retrieved',
        data: student,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/students/:id (admin only)
   */
  async getStudentById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const student = await db('students')
        .join('users', 'students.user_id', 'users.id')
        .join('programmes', 'students.programme_id', 'programmes.id')
        .where('students.id', req.params.id)
        .select(
          'students.*',
          'users.email',
          'programmes.name as programme_name',
          'programmes.level as programme_level'
        )
        .first();

      if (!student) throw new NotFoundError('Student');

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Student retrieved',
        data: student,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/students (admin/bursary only)
   */
  async listStudents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Number(req.query.limit) || 20);
      const offset = (page - 1) * limit;
      const search = req.query.search as string | undefined;
      const programmeId = req.query.programmeId as string | undefined;
      const status = req.query.status as string | undefined;

      let query = db('students')
        .join('users', 'students.user_id', 'users.id')
        .join('programmes', 'students.programme_id', 'programmes.id')
        .select(
          'students.id',
          'students.matric_number',
          'students.first_name',
          'students.last_name',
          'students.phone',
          'students.level',
          'students.current_session',
          'students.status',
          'users.email',
          'programmes.name as programme_name'
        );

      if (search) {
        query = query.where((qb) => {
          void qb
            .whereILike('students.first_name', `%${search}%`)
            .orWhereILike('students.last_name', `%${search}%`)
            .orWhereILike('students.matric_number', `%${search}%`)
            .orWhereILike('users.email', `%${search}%`);
        });
      }

      if (programmeId) query = query.where('students.programme_id', programmeId);
      if (status) query = query.where('students.status', status);

      const countResult = await query.clone().count('students.id as count').first() as { count: string } | undefined;
      const total = Number(countResult?.count || 0);
      const students = await query.orderBy('students.last_name').limit(limit).offset(offset);

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Students retrieved',
        data: students,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPrevPage: page > 1,
        },
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/students/me/invoices
   */
  async getMyInvoices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const student = await db('students').where({ user_id: req.user!.sub }).first() as { id: string } | undefined;
      if (!student) throw new NotFoundError('Student profile');

      const invoices = await invoiceService.getStudentInvoices(student.id, {
        academicSession: req.query.session as string | undefined,
        semester: req.query.semester as string | undefined,
        status: req.query.status as string | undefined,
      });

      res.status(StatusCodes.OK).json({
        success: true,
        message: 'Invoices retrieved',
        data: invoices,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/students/me/invoices/generate
   */
  async generateMyInvoice(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const student = await db('students').where({ user_id: req.user!.sub }).first() as { id: string } | undefined;
      if (!student) throw new NotFoundError('Student profile');

      const { academicSession, semester } = req.body as {
        academicSession: string;
        semester: string;
      };

      const invoice = await invoiceService.generateInvoice(
        student.id,
        academicSession,
        semester,
        req.user!.sub
      );

      res.status(StatusCodes.CREATED).json({
        success: true,
        message: 'Invoice generated successfully',
        data: invoice,
      } satisfies ApiResponse);
    } catch (error) {
      next(error);
    }
  }
}

export const studentController = new StudentController();
