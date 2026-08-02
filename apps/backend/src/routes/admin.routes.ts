/**
 * @file routes/admin.routes.ts
 * @description Admin-only routes for reports, user management, and dashboard.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { UserRole } from '@iith/shared';
import type { ApiResponse } from '@iith/shared';
import db from '../config/database';

export const adminRouter = Router();

// All admin routes require authentication + admin role
adminRouter.use(authenticate);
adminRouter.use(authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.BURSARY));

/**
 * GET /api/v1/admin/dashboard
 */
adminRouter.get('/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      totalStudents,
      totalPaymentsResult,
      pendingInvoices,
      todayPayments,
    ] = await Promise.all([
      db('students').where({ status: 'active' }).count('id as count').first(),
      db('payments').where({ status: 'success' }).sum('amount_kobo as total').first(),
      db('invoices').where({ status: 'unpaid' }).count('id as count').first(),
      db('payments')
        .where({ status: 'success' })
        .whereRaw('paid_at::date = CURRENT_DATE')
        .sum('amount_kobo as total')
        .count('id as count')
        .first(),
    ]) as [
      { count: string } | undefined,
      { total: string } | undefined,
      { count: string } | undefined,
      { total: string; count: string } | undefined,
    ];

    const totalRevenue = Number(totalPaymentsResult?.total || 0) / 100;
    const todayRevenue = Number(todayPayments?.total || 0) / 100;

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Dashboard data retrieved',
      data: {
        activeStudents: Number(totalStudents?.count || 0),
        totalRevenueNgn: totalRevenue,
        pendingInvoices: Number(pendingInvoices?.count || 0),
        todayRevenueNgn: todayRevenue,
        todayTransactions: Number(todayPayments?.count || 0),
      },
    } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/admin/reports/payments
 */
adminRouter.get('/reports/payments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Number(req.query.limit) || 20);
    const offset = (page - 1) * limit;

    let query = db('payments')
      .join('students', 'payments.student_id', 'students.id')
      .join('invoices', 'payments.invoice_id', 'invoices.id')
      .select(
        'payments.*',
        db.raw('payments.amount_kobo / 100.0 as amount_ngn'),
        'students.first_name',
        'students.last_name',
        'students.matric_number',
        'invoices.invoice_number',
        'invoices.academic_session',
        'invoices.semester'
      );

    if (req.query.status) query = query.where('payments.status', req.query.status as string);
    if (req.query.provider) query = query.where('payments.provider', req.query.provider as string);
    if (req.query.from) query = query.where('payments.created_at', '>=', req.query.from as string);
    if (req.query.to) query = query.where('payments.created_at', '<=', req.query.to as string);

    const countResult = await query.clone().count('payments.id as count').first() as { count: string } | undefined;
    const total = Number(countResult?.count || 0);
    const payments = await query.orderBy('payments.created_at', 'desc').limit(limit).offset(offset);

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Payment report retrieved',
      data: payments,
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
});

/**
 * GET /api/v1/admin/programmes
 */
adminRouter.get('/programmes', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const programmes = await db('programmes')
      .join('schools', 'programmes.school_id', 'schools.id')
      .select('programmes.*', 'schools.name as school_name', 'schools.code as school_code')
      .orderBy('programmes.level')
      .orderBy('programmes.name');

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Programmes retrieved',
      data: programmes,
    } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});
