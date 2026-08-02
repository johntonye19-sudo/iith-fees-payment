/**
 * @file services/fee.service.ts
 * @description Fee structure management: CRUD operations for admin,
 * fee lookup for students. All amounts in kobo internally.
 */

import db from '../config/database';
import { cache } from '../config/redis';
import { NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';
import type { FeeStructure, PaginationMeta } from '@iith/shared';

/** Convert kobo to Naira for API responses */
const koboToNgn = (kobo: number): number => kobo / 100;

/** Convert Naira to kobo for DB storage */
const ngnToKobo = (ngn: number): number => Math.round(ngn * 100);

/** Cache TTL for fee structures: 10 minutes */
const FEE_CACHE_TTL = 600;

export class FeeService {
  /**
   * List all fee structures for a programme/session/semester.
   * Cached in Redis for performance.
   */
  async getFeeStructures(filters: {
    programmeId?: string;
    academicSession?: string;
    semester?: string;
    yearOfStudy?: number;
    isActive?: boolean;
    page?: number;
    limit?: number;
  }): Promise<{ data: FeeStructure[]; meta: PaginationMeta }> {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    const cacheKey = `fees:list:${JSON.stringify(filters)}`;
    const cached = await cache.get<{ data: FeeStructure[]; meta: PaginationMeta }>(cacheKey);
    if (cached) return cached;

    let query = db('fee_structures')
      .join('programmes', 'fee_structures.programme_id', 'programmes.id')
      .join('schools', 'programmes.school_id', 'schools.id')
      .select(
        'fee_structures.*',
        'programmes.name as programme_name',
        'programmes.level as programme_level',
        'schools.name as school_name'
      );

    if (filters.programmeId) query = query.where('fee_structures.programme_id', filters.programmeId);
    if (filters.academicSession) query = query.where('fee_structures.academic_session', filters.academicSession);
    if (filters.semester) query = query.where('fee_structures.semester', filters.semester);
    if (filters.yearOfStudy) query = query.where('fee_structures.year_of_study', filters.yearOfStudy);
    if (filters.isActive !== undefined) query = query.where('fee_structures.is_active', filters.isActive);

    const countResult = await query.clone().count('fee_structures.id as count').first() as { count: string };
    const total = Number(countResult?.count ?? 0);

    const rows = await query.orderBy('fee_structures.category').limit(limit).offset(offset);

    const data: FeeStructure[] = rows.map((r: Record<string, unknown>) => ({
      ...r,
      amountNgn: koboToNgn(r.amountKobo as number),
      programme: {
        id: r.programmeId as string,
        name: r.programmeName as string,
        level: r.programmeLevel,
        schoolId: r.schoolId as string,
        school: { name: r.schoolName },
      },
    })) as FeeStructure[];

    const result = {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    };

    await cache.set(cacheKey, result, FEE_CACHE_TTL);
    return result;
  }

  /**
   * Get a single fee structure by ID.
   */
  async getFeeStructureById(id: string): Promise<FeeStructure> {
    const row = await db('fee_structures')
      .join('programmes', 'fee_structures.programme_id', 'programmes.id')
      .where('fee_structures.id', id)
      .select('fee_structures.*', 'programmes.name as programme_name', 'programmes.level as programme_level')
      .first() as (Record<string, unknown> & { amountKobo: number }) | undefined;

    if (!row) throw new NotFoundError('Fee structure');

    return { ...row, amountNgn: koboToNgn(row.amountKobo) } as unknown as FeeStructure;
  }

  /**
   * Create a new fee structure (admin only).
   */
  async createFeeStructure(
    data: {
      programmeId: string;
      academicSession: string;
      semester: string;
      yearOfStudy: number;
      category: string;
      description: string;
      amountNgn: number;
      isMandatory: boolean;
    },
    createdBy: string
  ): Promise<FeeStructure> {
    // Validate programme exists
    const programme = await db('programmes').where({ id: data.programmeId, is_active: true }).first();
    if (!programme) throw new NotFoundError('Programme');

    const [fee] = await db('fee_structures')
      .insert({
        programme_id: data.programmeId,
        academic_session: data.academicSession,
        semester: data.semester,
        year_of_study: data.yearOfStudy,
        category: data.category,
        description: data.description,
        amount_kobo: ngnToKobo(data.amountNgn),
        is_mandatory: data.isMandatory,
        is_active: true,
        created_by: createdBy,
        updated_by: createdBy,
      })
      .returning('*') as Array<Record<string, unknown> & { id: string; amountKobo: number }>;

    // Invalidate cache
    await cache.delPattern('fees:list:*');

    logger.info({ feeId: fee.id, createdBy }, 'Fee structure created');
    return { ...fee, amountNgn: koboToNgn(fee.amountKobo) } as unknown as FeeStructure;
  }

  /**
   * Update a fee structure (admin only).
   */
  async updateFeeStructure(
    id: string,
    data: Partial<{
      description: string;
      amountNgn: number;
      isMandatory: boolean;
      isActive: boolean;
    }>,
    updatedBy: string
  ): Promise<FeeStructure> {
    const existing = await db('fee_structures').where({ id }).first();
    if (!existing) throw new NotFoundError('Fee structure');

    const updateData: Record<string, unknown> = { updated_by: updatedBy };
    if (data.description !== undefined) updateData.description = data.description;
    if (data.amountNgn !== undefined) updateData.amount_kobo = ngnToKobo(data.amountNgn);
    if (data.isMandatory !== undefined) updateData.is_mandatory = data.isMandatory;
    if (data.isActive !== undefined) updateData.is_active = data.isActive;

    const [updated] = await db('fee_structures').where({ id }).update(updateData).returning('*') as Array<Record<string, unknown> & { id: string; amountKobo: number }>;

    await cache.delPattern('fees:list:*');

    logger.info({ feeId: id, updatedBy }, 'Fee structure updated');
    return { ...updated, amountNgn: koboToNgn(updated.amountKobo) } as unknown as FeeStructure;
  }

  /**
   * Get all fees applicable to a specific student for a given semester.
   */
  async getStudentFees(
    studentId: string,
    academicSession: string,
    semester: string
  ): Promise<FeeStructure[]> {
    const student = await db('students')
      .where({ id: studentId })
      .select('programme_id', 'year_of_study', 'level')
      .first() as { programmeId: string; yearOfStudy: number; level: string } | undefined;

    if (!student) throw new NotFoundError('Student');

    const fees = await db('fee_structures')
      .where({
        programme_id: student.programmeId,
        academic_session: academicSession,
        semester,
        year_of_study: student.yearOfStudy,
        is_active: true,
      })
      .orderBy('is_mandatory', 'desc')
      .orderBy('category') as Array<Record<string, unknown> & { amountKobo: number }>;

    return fees.map((f) => ({ ...f, amountNgn: koboToNgn(f.amountKobo) })) as unknown as FeeStructure[];
  }
}

export const feeService = new FeeService();
