/**
 * @file services/invoice.service.ts
 * @description Invoice generation and management.
 * Generates one invoice per student per semester containing all applicable fees.
 */

import db from '../config/database';
import { NotFoundError, ConflictError } from '../utils/errors';
import { logger } from '../utils/logger';
import { generateReference } from '../utils/reference';
import type { Invoice } from '@iith/shared';

const koboToNgn = (kobo: number): number => kobo / 100;

export class InvoiceService {
  /**
   * Generate a new invoice for a student for a given academic session + semester.
   * Automatically pulls applicable fee structures.
   */
  async generateInvoice(
    studentId: string,
    academicSession: string,
    semester: string,
    generatedBy?: string
  ): Promise<Invoice> {
    // Check for existing invoice
    const existing = await db('invoices')
      .where({ student_id: studentId, academic_session: academicSession, semester })
      .first();

    if (existing) {
      throw new ConflictError(
        `Invoice for ${academicSession} ${semester} semester already exists (${existing.invoiceNumber})`
      );
    }

    // Get student with programme info
    const student = await db('students')
      .where({ id: studentId })
      .join('programmes', 'students.programme_id', 'programmes.id')
      .select(
        'students.*',
        'programmes.name as programme_name',
        'programmes.level as programme_level'
      )
      .first();

    if (!student) throw new NotFoundError('Student');

    // Fetch applicable fee structures
    const fees = await db('fee_structures')
      .where({
        programme_id: student.programmeId,
        academic_session: academicSession,
        semester,
        year_of_study: student.yearOfStudy,
        is_active: true,
      })
      .orderBy('is_mandatory', 'desc');

    if (fees.length === 0) {
      throw new NotFoundError(
        `No fee structures found for ${student.programmeName} (${academicSession}, ${semester} semester, Year ${student.yearOfStudy}). Please contact the Bursary office.`
      );
    }

    const totalKobo = fees.reduce((sum: number, f: { amountKobo: number }) => sum + f.amountKobo, 0);
    const dueDate = this.calculateDueDate(academicSession, semester as 'first' | 'second');

    // Use a transaction for atomicity
    const invoice = await db.transaction(async (trx) => {
      const [inv] = await trx('invoices')
        .insert({
          invoice_number: await generateReference('INV'),
          student_id: studentId,
          academic_session: academicSession,
          semester,
          subtotal_kobo: totalKobo,
          total_kobo: totalKobo,
          paid_amount_kobo: 0,
          balance_kobo: totalKobo,
          status: 'unpaid',
          due_date: dueDate,
          generated_by: generatedBy || null,
        })
        .returning('*');

      // Insert line items
      const items = fees.map((f: { id: string; description: string; category: string; amountKobo: number }) => ({
        invoice_id: inv.id,
        fee_structure_id: f.id,
        description: f.description,
        category: f.category,
        amount_kobo: f.amountKobo,
      }));

      await trx('invoice_items').insert(items);

      return inv;
    });

    logger.info({ invoiceId: invoice.id, studentId, totalNgn: koboToNgn(totalKobo) }, 'Invoice generated');

    return this.getInvoiceById(invoice.id);
  }

  /**
   * Get a full invoice with all items and payment history.
   */
  async getInvoiceById(id: string): Promise<Invoice> {
    const invoice = await db('invoices')
      .where('invoices.id', id)
      .join('students', 'invoices.student_id', 'students.id')
      .select('invoices.*', 'students.first_name', 'students.last_name', 'students.matric_number')
      .first();

    if (!invoice) throw new NotFoundError('Invoice');

    const items = await db('invoice_items')
      .where({ invoice_id: id })
      .join('fee_structures', 'invoice_items.fee_structure_id', 'fee_structures.id')
      .select('invoice_items.*', 'fee_structures.description as fee_description');

    const payments = await db('payments')
      .where({ invoice_id: id, status: 'success' })
      .orderBy('paid_at', 'desc');

    return {
      ...invoice,
      subtotalNgn: koboToNgn(invoice.subtotalKobo),
      totalNgn: koboToNgn(invoice.totalKobo),
      paidAmountNgn: koboToNgn(invoice.paidAmountKobo),
      balanceNgn: koboToNgn(invoice.balanceKobo),
      items: items.map((item) => ({ ...item, amountNgn: koboToNgn(item.amountKobo) })),
      payments: payments.map((p) => ({ ...p, amountNgn: koboToNgn(p.amountKobo) })),
    };
  }

  /**
   * Get all invoices for a student.
   */
  async getStudentInvoices(
    studentId: string,
    filters: { academicSession?: string; semester?: string; status?: string }
  ): Promise<Invoice[]> {
    let query = db('invoices').where({ student_id: studentId });

    if (filters.academicSession) query = query.where({ academic_session: filters.academicSession });
    if (filters.semester) query = query.where({ semester: filters.semester });
    if (filters.status) query = query.where({ status: filters.status });

    const invoices = await query.orderBy('created_at', 'desc');

    return invoices.map((inv) => ({
      ...inv,
      subtotalNgn: koboToNgn(inv.subtotalKobo),
      totalNgn: koboToNgn(inv.totalKobo),
      paidAmountNgn: koboToNgn(inv.paidAmountKobo),
      balanceNgn: koboToNgn(inv.balanceKobo),
    }));
  }

  /**
   * Update invoice status after a successful payment.
   * Called by PaymentService after webhook confirmation.
   */
  async recordPayment(invoiceId: string, amountKobo: number): Promise<void> {
    await db.transaction(async (trx) => {
      const invoice = await trx('invoices').where({ id: invoiceId }).forUpdate().first();
      if (!invoice) throw new NotFoundError('Invoice');

      const newPaidAmount = invoice.paidAmountKobo + amountKobo;
      const newBalance = invoice.totalKobo - newPaidAmount;
      let newStatus = 'partial';
      if (newBalance <= 0) newStatus = 'paid';
      if (newPaidAmount === 0) newStatus = 'unpaid';

      await trx('invoices').where({ id: invoiceId }).update({
        paid_amount_kobo: newPaidAmount,
        balance_kobo: Math.max(0, newBalance),
        status: newStatus,
      });
    });
  }

  private calculateDueDate(session: string, semester: 'first' | 'second'): Date {
    // Due 30 days after the start of each semester
    const year = parseInt(session.split('/')[0]);
    const dueDate = new Date(
      semester === 'first' ? `${year}-10-30` : `${year + 1}-03-31`
    );
    return dueDate;
  }
}

export const invoiceService = new InvoiceService();
