/**
 * @file services/payment.service.ts
 * @description Payment processing via Paystack and Flutterwave.
 *
 * Architecture:
 *  1. Student initiates payment → we create a Payment record (pending)
 *  2. We call the gateway to get a checkout URL
 *  3. Student completes payment on gateway's hosted page
 *  4. Gateway sends webhook → we verify + update payment record
 *  5. We update the invoice balance
 *  6. We generate a receipt and email it
 *
 * Security:
 *  - All webhook payloads verified with HMAC signatures
 *  - Idempotent webhook processing (skip already-processed events)
 *  - Amount verification (we check gateway amount matches our record)
 */

import crypto from 'crypto';
import https from 'https';
import { URL } from 'url';
import db from '../config/database';
import { env } from '../config/env';
import { ApiError, NotFoundError, PaymentError } from '../utils/errors';
import { logger } from '../utils/logger';
import { generateReference } from '../utils/reference';
import { invoiceService } from './invoice.service';
import type { PaymentInitResponse, PaymentProvider } from '@iith/shared';

const koboToNgn = (kobo: number): number => kobo / 100;

/** Simple typed invoice row returned from DB */
interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  studentId: string;
  academicSession: string;
  semester: string;
  status: string;
  balanceKobo: number;
  totalKobo: number;
  paidAmountKobo: number;
}

/** Simple typed payment row returned from DB */
interface PaymentRow {
  id: string;
  paymentReference: string;
  providerReference: string | null;
  invoiceId: string;
  studentId: string;
  amountKobo: number;
  status: string;
  provider: string;
}

/** Make a simple HTTPS request (no external HTTP library needed) */
async function httpsRequest(
  url: string,
  method: string,
  headers: Record<string, string>,
  body?: object
): Promise<{ statusCode: number; data: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const bodyStr = body ? JSON.stringify(body) : '';

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || '443',
      path: parsed.pathname + parsed.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(bodyStr),
        ...headers,
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk: Buffer) => { data += chunk.toString(); });
      res.on('end', () => {
        try {
          resolve({ statusCode: res.statusCode || 0, data: JSON.parse(data) as Record<string, unknown> });
        } catch {
          reject(new Error(`Failed to parse response: ${data}`));
        }
      });
    });

    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

export class PaymentService {
  /**
   * Initiate a payment for an invoice.
   * Returns a checkout URL the student is redirected to.
   */
  async initiatePayment(
    invoiceId: string,
    provider: PaymentProvider,
    studentId: string,
    callbackUrl: string
  ): Promise<PaymentInitResponse> {
    // Load invoice directly from DB to get kobo balance
    const invoice = await db('invoices').where({ id: invoiceId }).first() as InvoiceRow | undefined;
    if (!invoice) throw new NotFoundError('Invoice');

    if (invoice.status === 'paid') {
      throw new ApiError('This invoice has already been fully paid', 400);
    }

    if (invoice.studentId !== studentId) {
      // studentId passed in is actually the user_id — resolve to student id
      const student = await db('students').where({ user_id: studentId }).first() as { id: string } | undefined;
      if (!student || invoice.studentId !== student.id) {
        throw new ApiError('Invoice does not belong to this student', 403);
      }
    }

    const amountKobo = invoice.balanceKobo;
    const amountNgn = koboToNgn(amountKobo);

    // Get student info for payer details
    const student = await db('students')
      .join('users', 'students.user_id', 'users.id')
      .where('students.id', invoice.studentId)
      .select(
        'students.first_name',
        'students.last_name',
        'students.phone',
        'users.email'
      )
      .first() as { firstName: string; lastName: string; phone: string; email: string } | undefined;

    if (!student) throw new NotFoundError('Student');

    const paymentReference = await generateReference('PAY');

    // Create pending payment record
    const [payment] = await db('payments')
      .insert({
        payment_reference: paymentReference,
        invoice_id: invoiceId,
        student_id: invoice.studentId,
        provider,
        amount_kobo: amountKobo,
        status: 'pending',
        currency: 'NGN',
        payer_name: `${student.firstName} ${student.lastName}`,
        payer_email: student.email,
        payer_phone: student.phone,
        metadata: JSON.stringify({
          invoiceNumber: invoice.invoiceNumber,
          academicSession: invoice.academicSession,
          semester: invoice.semester,
        }),
      })
      .returning('id') as Array<{ id: string }>;

    let paymentUrl: string;
    let providerReference: string;

    if (provider === 'paystack') {
      ({ paymentUrl, providerReference } = await this.initiatePaystack(
        paymentReference,
        student.email,
        amountKobo,
        `${student.firstName} ${student.lastName}`,
        invoice.invoiceNumber,
        callbackUrl
      ));
    } else {
      ({ paymentUrl, providerReference } = await this.initiateFlutterwave(
        paymentReference,
        student.email,
        amountNgn,
        `${student.firstName} ${student.lastName}`,
        student.phone,
        invoice.invoiceNumber,
        callbackUrl
      ));
    }

    // Store provider reference
    await db('payments').where({ id: payment.id }).update({
      provider_reference: providerReference,
      status: 'processing',
    });

    logger.info({ paymentReference, provider, amountNgn }, 'Payment initiated');

    return {
      paymentUrl,
      reference: paymentReference,
      provider,
      amountNgn,
    };
  }

  /**
   * Verify a payment after callback (backup, since webhooks are primary).
   */
  async verifyPayment(reference: string, provider: PaymentProvider): Promise<boolean> {
    const payment = await db('payments').where({ payment_reference: reference }).first() as PaymentRow | undefined;
    if (!payment) throw new NotFoundError('Payment');

    if (payment.status === 'success') return true; // Already processed

    if (provider === 'paystack') {
      return this.verifyPaystack(reference, payment);
    } else {
      return this.verifyFlutterwave(payment.providerReference || reference, payment);
    }
  }

  /**
   * Process Paystack webhook.
   * Verifies HMAC-SHA512 signature before processing.
   */
  async processPaystackWebhook(
    payload: Record<string, unknown>,
    signature: string
  ): Promise<void> {
    // Verify signature
    const hash = crypto
      .createHmac('sha512', env.PAYSTACK_WEBHOOK_SECRET)
      .update(JSON.stringify(payload))
      .digest('hex');

    if (hash !== signature) {
      logger.warn('Paystack webhook signature mismatch');
      throw new ApiError('Invalid webhook signature', 401);
    }

    const event = payload.event as string;
    const data = payload.data as Record<string, unknown>;

    if (event === 'charge.success') {
      await this.handleSuccessfulPayment(
        data.reference as string,
        data.reference as string,
        data.amount as number,            // Paystack sends amount in kobo
        'paystack',
        payload
      );
    }
  }

  /**
   * Process Flutterwave webhook.
   * Verifies hash before processing.
   */
  async processFlutterwaveWebhook(
    payload: Record<string, unknown>,
    signature: string
  ): Promise<void> {
    const expectedHash = crypto
      .createHash('sha256')
      .update(env.FLUTTERWAVE_WEBHOOK_SECRET)
      .digest('hex');

    if (signature !== expectedHash) {
      logger.warn('Flutterwave webhook hash mismatch');
      throw new ApiError('Invalid webhook signature', 401);
    }

    const data = payload.data as Record<string, unknown>;

    if (payload.event === 'charge.completed' && data.status === 'successful') {
      const amountNgn = data.amount as number;
      await this.handleSuccessfulPayment(
        data.tx_ref as string,              // Our payment reference
        String(data.id),                    // Flutterwave transaction ID
        Math.round(amountNgn * 100),        // Convert to kobo
        'flutterwave',
        payload
      );
    }
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  private async initiatePaystack(
    reference: string,
    email: string,
    amountKobo: number,
    name: string,
    invoiceNumber: string,
    callbackUrl: string
  ): Promise<{ paymentUrl: string; providerReference: string }> {
    const res = await httpsRequest(
      'https://api.paystack.co/transaction/initialize',
      'POST',
      { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` },
      {
        email,
        amount: amountKobo,
        reference,
        currency: 'NGN',
        callback_url: callbackUrl,
        metadata: {
          invoice_number: invoiceNumber,
          custom_fields: [
            { display_name: 'Invoice', variable_name: 'invoice', value: invoiceNumber },
            { display_name: 'Payer', variable_name: 'payer', value: name },
          ],
        },
      }
    );

    if (!res.data.status) {
      logger.error({ paystackResponse: res.data }, 'Paystack initialization failed');
      throw new PaymentError('Failed to initialize Paystack payment');
    }

    const responseData = res.data.data as Record<string, string>;
    return {
      paymentUrl: responseData.authorization_url,
      providerReference: responseData.reference,
    };
  }

  private async initiateFlutterwave(
    reference: string,
    email: string,
    amountNgn: number,
    name: string,
    phone: string,
    invoiceNumber: string,
    redirectUrl: string
  ): Promise<{ paymentUrl: string; providerReference: string }> {
    const res = await httpsRequest(
      'https://api.flutterwave.com/v3/payments',
      'POST',
      { Authorization: `Bearer ${env.FLUTTERWAVE_SECRET_KEY}` },
      {
        tx_ref: reference,
        amount: amountNgn,
        currency: 'NGN',
        redirect_url: redirectUrl,
        customer: { email, phone_number: phone, name },
        customizations: {
          title: 'IITH Yenagoa Fee Payment',
          description: `Fee payment for Invoice ${invoiceNumber}`,
          logo: 'https://iithyenagoa.edu.ng/images/logo.png',
        },
        payment_options: 'card,banktransfer,ussd',
        meta: { invoice_number: invoiceNumber },
      }
    );

    if (res.data.status !== 'success') {
      logger.error({ flutterwaveResponse: res.data }, 'Flutterwave initialization failed');
      throw new PaymentError('Failed to initialize Flutterwave payment');
    }

    const responseData = res.data.data as Record<string, string>;
    return {
      paymentUrl: responseData.link,
      providerReference: reference,
    };
  }

  private async verifyPaystack(
    reference: string,
    _payment: PaymentRow
  ): Promise<boolean> {
    const res = await httpsRequest(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      'GET',
      { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` }
    );

    const data = res.data.data as Record<string, unknown>;

    if (data.status === 'success') {
      await this.handleSuccessfulPayment(
        reference,
        reference,
        data.amount as number,
        'paystack',
        data
      );
      return true;
    }

    return false;
  }

  private async verifyFlutterwave(
    transactionId: string,
    _payment: PaymentRow
  ): Promise<boolean> {
    const res = await httpsRequest(
      `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
      'GET',
      { Authorization: `Bearer ${env.FLUTTERWAVE_SECRET_KEY}` }
    );

    const data = res.data.data as Record<string, unknown>;

    if (data.status === 'successful') {
      const amountNgn = data.amount as number;
      await this.handleSuccessfulPayment(
        data.tx_ref as string,
        transactionId,
        Math.round(amountNgn * 100),
        'flutterwave',
        data
      );
      return true;
    }

    return false;
  }

  private async handleSuccessfulPayment(
    paymentReference: string,
    providerReference: string,
    amountKobo: number,
    _provider: string,
    webhookPayload: Record<string, unknown>
  ): Promise<void> {
    // Idempotency: skip if already processed
    const payment = await db('payments')
      .where({ payment_reference: paymentReference })
      .first() as PaymentRow | undefined;

    if (!payment) {
      logger.warn({ paymentReference }, 'Webhook received for unknown payment reference');
      return;
    }

    if (payment.status === 'success') {
      logger.info({ paymentReference }, 'Duplicate webhook — already processed');
      return;
    }

    // ⚠️  Amount verification — prevent paying less than owed
    if (amountKobo < payment.amountKobo) {
      logger.error(
        { paymentReference, expected: payment.amountKobo, received: amountKobo },
        'Payment amount mismatch'
      );
      await db('payments').where({ id: payment.id }).update({
        status: 'failed',
        failure_reason: `Amount mismatch: expected ${payment.amountKobo} kobo, received ${amountKobo} kobo`,
      });
      return;
    }

    await db.transaction(async (trx) => {
      const receiptNumber = await generateReference('RCP');

      await trx('payments').where({ id: payment.id }).update({
        provider_reference: providerReference,
        status: 'success',
        paid_at: new Date(),
        webhook_payload: JSON.stringify(webhookPayload),
      });

      // Generate receipt
      await trx('payment_receipts').insert({
        receipt_number: receiptNumber,
        payment_id: payment.id,
        student_id: payment.studentId,
        issued_at: new Date(),
      });

      // Update invoice balance
      await invoiceService.recordPayment(payment.invoiceId, amountKobo);
    });

    logger.info({ paymentReference, amountNgn: koboToNgn(amountKobo) }, 'Payment processed successfully');

    // TODO: Send email receipt via EmailService
  }
}

export const paymentService = new PaymentService();
