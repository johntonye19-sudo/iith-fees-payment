/**
 * @file migrations/003_create_fees_and_payments.ts
 * @description Creates fee structures, invoices, invoice items, payments, and receipts.
 * All monetary values are stored in kobo (smallest NGN unit) as integers to avoid
 * floating-point precision errors.
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // ── Fee Structures ─────────────────────────────────────────────────────────
  // Admin-configurable fee schedule per programme/session/semester/year
  await knex.schema.createTable('fee_structures', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('programme_id').notNullable().references('id').inTable('programmes').onDelete('RESTRICT');
    table.string('academic_session', 9).notNullable(); // e.g. 2025/2026
    table.enum('semester', ['first', 'second']).notNullable();
    table.integer('year_of_study').notNullable(); // 1 or 2
    table
      .enum('category', [
        'tuition', 'application', 'acceptance', 'registration', 'examination',
        'library', 'laboratory', 'sport', 'student_union', 'medical',
        'development', 'identity_card', 'siwes', 'project', 'other',
      ])
      .notNullable();
    table.string('description', 500).notNullable();
    table.bigInteger('amount_kobo').notNullable(); // Store in kobo (1 NGN = 100 kobo)
    table.boolean('is_mandatory').notNullable().defaultTo(true);
    table.boolean('is_active').notNullable().defaultTo(true);
    table.uuid('created_by').nullable().references('id').inTable('users').onDelete('SET NULL');
    table.uuid('updated_by').nullable().references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.index(['programme_id', 'academic_session', 'semester', 'year_of_study']);
    table.index(['is_active']);
  });

  // ── Invoices ───────────────────────────────────────────────────────────────
  await knex.schema.createTable('invoices', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('invoice_number', 30).notNullable().unique(); // INV-YYYYMMDD-XXXXXX
    table.uuid('student_id').notNullable().references('id').inTable('students').onDelete('RESTRICT');
    table.string('academic_session', 9).notNullable();
    table.enum('semester', ['first', 'second']).notNullable();
    table.bigInteger('subtotal_kobo').notNullable().defaultTo(0);
    table.bigInteger('total_kobo').notNullable().defaultTo(0);
    table.bigInteger('paid_amount_kobo').notNullable().defaultTo(0);
    table.bigInteger('balance_kobo').notNullable().defaultTo(0);
    table.enum('status', ['unpaid', 'partial', 'paid']).notNullable().defaultTo('unpaid');
    table.date('due_date').notNullable();
    table.uuid('generated_by').nullable().references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.index(['student_id', 'academic_session', 'semester']);
    table.index(['invoice_number']);
    table.index(['status']);
    table.unique(['student_id', 'academic_session', 'semester']); // One invoice per student per semester
  });

  // ── Invoice Items ──────────────────────────────────────────────────────────
  await knex.schema.createTable('invoice_items', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('invoice_id').notNullable().references('id').inTable('invoices').onDelete('CASCADE');
    table.uuid('fee_structure_id').notNullable().references('id').inTable('fee_structures').onDelete('RESTRICT');
    table.string('description', 500).notNullable();
    table
      .enum('category', [
        'tuition', 'application', 'acceptance', 'registration', 'examination',
        'library', 'laboratory', 'sport', 'student_union', 'medical',
        'development', 'identity_card', 'siwes', 'project', 'other',
      ])
      .notNullable();
    table.bigInteger('amount_kobo').notNullable();
    table.timestamps(true, true);
    table.index(['invoice_id']);
    table.index(['fee_structure_id']);
  });

  // ── Payments ───────────────────────────────────────────────────────────────
  await knex.schema.createTable('payments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('payment_reference', 50).notNullable().unique(); // IITH-YYYYMMDD-XXXXXX
    table.string('provider_reference', 200).nullable().unique();  // Gateway reference
    table.uuid('invoice_id').notNullable().references('id').inTable('invoices').onDelete('RESTRICT');
    table.uuid('student_id').notNullable().references('id').inTable('students').onDelete('RESTRICT');
    table.enum('provider', ['paystack', 'flutterwave']).notNullable();
    table.bigInteger('amount_kobo').notNullable();
    table
      .enum('status', ['pending', 'processing', 'success', 'failed', 'refunded', 'cancelled'])
      .notNullable()
      .defaultTo('pending');
    table.string('currency', 3).notNullable().defaultTo('NGN');
    table.string('payer_name', 200).notNullable();
    table.string('payer_email', 320).notNullable();
    table.string('payer_phone', 20).nullable();
    table.jsonb('metadata').nullable();
    table.jsonb('webhook_payload').nullable();
    table.timestamp('paid_at').nullable();
    table.text('failure_reason').nullable();
    table.timestamps(true, true);
    table.index(['payment_reference']);
    table.index(['provider_reference']);
    table.index(['invoice_id']);
    table.index(['student_id']);
    table.index(['status']);
    table.index(['paid_at']);
    table.index(['provider']);
  });

  // ── Payment Receipts ───────────────────────────────────────────────────────
  await knex.schema.createTable('payment_receipts', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('receipt_number', 30).notNullable().unique(); // RCP-YYYYMMDD-XXXXXX
    table.uuid('payment_id').notNullable().unique().references('id').inTable('payments').onDelete('RESTRICT');
    table.uuid('student_id').notNullable().references('id').inTable('students').onDelete('RESTRICT');
    table.timestamp('issued_at').notNullable().defaultTo(knex.fn.now());
    table.string('receipt_url', 500).nullable();
    table.timestamps(true, true);
    table.index(['payment_id']);
    table.index(['student_id']);
    table.index(['receipt_number']);
  });

  // ── Audit Log ──────────────────────────────────────────────────────────────
  await knex.schema.createTable('audit_logs', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').nullable().references('id').inTable('users').onDelete('SET NULL');
    table.string('action', 100).notNullable();
    table.string('entity_type', 100).notNullable();
    table.string('entity_id', 100).nullable();
    table.jsonb('old_values').nullable();
    table.jsonb('new_values').nullable();
    table.string('ip_address', 45).nullable();
    table.string('user_agent', 500).nullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.index(['user_id']);
    table.index(['action']);
    table.index(['entity_type', 'entity_id']);
    table.index(['created_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('audit_logs');
  await knex.schema.dropTableIfExists('payment_receipts');
  await knex.schema.dropTableIfExists('payments');
  await knex.schema.dropTableIfExists('invoice_items');
  await knex.schema.dropTableIfExists('invoices');
  await knex.schema.dropTableIfExists('fee_structures');
}
