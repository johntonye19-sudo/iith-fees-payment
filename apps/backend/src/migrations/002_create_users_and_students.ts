/**
 * @file migrations/002_create_users_and_students.ts
 * @description Creates users (auth) and students (profile) tables.
 * Uses UUID primary keys, bcrypt-hashed passwords, and proper constraints.
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Enable pgcrypto extension for gen_random_uuid()
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

  // ── Users ──────────────────────────────────────────────────────────────────
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('email', 320).notNullable().unique();
    table.string('password_hash', 255).notNullable();
    table
      .enum('role', ['student', 'staff', 'admin', 'super_admin', 'bursary'])
      .notNullable()
      .defaultTo('student');
    table.boolean('is_email_verified').notNullable().defaultTo(false);
    table.boolean('is_active').notNullable().defaultTo(true);
    table.string('email_verification_token', 255).nullable();
    table.timestamp('email_verification_token_expires_at').nullable();
    table.string('password_reset_token', 255).nullable();
    table.timestamp('password_reset_token_expires_at').nullable();
    table.timestamp('last_login_at').nullable();
    table.integer('failed_login_attempts').notNullable().defaultTo(0);
    table.timestamp('locked_until').nullable();
    table.timestamps(true, true);
    table.index(['email']);
    table.index(['role']);
    table.index(['is_active']);
  });

  // ── Refresh Tokens ─────────────────────────────────────────────────────────
  await knex.schema.createTable('refresh_tokens', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.string('token_hash', 255).notNullable().unique();
    table.timestamp('expires_at').notNullable();
    table.boolean('is_revoked').notNullable().defaultTo(false);
    table.string('user_agent', 500).nullable();
    table.string('ip_address', 45).nullable();
    table.timestamps(true, true);
    table.index(['user_id']);
    table.index(['token_hash']);
    table.index(['expires_at']);
  });

  // ── Students ───────────────────────────────────────────────────────────────
  await knex.schema.createTable('students', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').notNullable().unique().references('id').inTable('users').onDelete('CASCADE');
    table.string('matric_number', 20).notNullable().unique();
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100).notNullable();
    table.string('other_name', 100).nullable();
    table.string('phone', 20).notNullable();
    table.date('date_of_birth').notNullable();
    table.enum('gender', ['male', 'female', 'other']).notNullable();
    table.string('state_of_origin', 50).notNullable();
    table.text('address').notNullable();
    table.uuid('programme_id').notNullable().references('id').inTable('programmes').onDelete('RESTRICT');
    table.enum('level', ['nd', 'hnd', 'cves']).notNullable();
    table.enum('current_semester', ['first', 'second']).notNullable().defaultTo('first');
    table.string('current_session', 9).notNullable(); // e.g. 2025/2026
    table.integer('year_of_study').notNullable().defaultTo(1);
    table
      .enum('status', ['active', 'suspended', 'graduated', 'withdrawn', 'deferred'])
      .notNullable()
      .defaultTo('active');
    table.string('guardian_name', 200).nullable();
    table.string('guardian_phone', 20).nullable();
    table.string('profile_image_url', 500).nullable();
    table.timestamps(true, true);
    table.index(['user_id']);
    table.index(['matric_number']);
    table.index(['programme_id']);
    table.index(['current_session']);
    table.index(['status']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('students');
  await knex.schema.dropTableIfExists('refresh_tokens');
  await knex.schema.dropTableIfExists('users');
}
