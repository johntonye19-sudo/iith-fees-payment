/**
 * @file migrations/001_create_schools_and_programmes.ts
 * @description Creates the foundational academic structure tables.
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // ── Schools ────────────────────────────────────────────────────────────────
  await knex.schema.createTable('schools', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name', 255).notNullable();
    table.string('code', 20).notNullable().unique();
    table.text('description');
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamps(true, true); // created_at, updated_at
    table.index(['code']);
    table.index(['is_active']);
  });

  // ── Programmes ────────────────────────────────────────────────────────────
  await knex.schema.createTable('programmes', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name', 255).notNullable();
    table.string('level', 10).notNullable(); // nd | hnd | cves
    table.uuid('school_id').notNullable().references('id').inTable('schools').onDelete('RESTRICT');
    table.integer('duration_years').notNullable().defaultTo(2);
    table.text('description');
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamps(true, true);
    table.index(['level']);
    table.index(['school_id']);
    table.index(['is_active']);
    table.unique(['name', 'level']); // Same programme name cannot repeat at same level
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('programmes');
  await knex.schema.dropTableIfExists('schools');
}
