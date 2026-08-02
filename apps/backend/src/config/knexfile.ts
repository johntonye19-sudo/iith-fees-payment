/**
 * @file config/knexfile.ts
 * @description Knex configuration for CLI (migrations, seeds).
 */

import type { Knex } from 'knex';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config: { [key: string]: Knex.Config } = {
  development: {
    client: 'pg',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME || 'iith_fees',
      user: process.env.DB_USER || 'iith_admin',
      password: process.env.DB_PASSWORD || '',
    },
    migrations: {
      directory: path.resolve(__dirname, '../migrations'),
      extension: 'ts',
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: path.resolve(__dirname, '../seeds'),
      extension: 'ts',
    },
  },
  test: {
    client: 'pg',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME || 'iith_fees_test',
      user: process.env.DB_USER || 'iith_admin',
      password: process.env.DB_PASSWORD || '',
    },
    migrations: {
      directory: path.resolve(__dirname, '../migrations'),
      extension: 'ts',
      tableName: 'knex_migrations',
    },
    seeds: {
      directory: path.resolve(__dirname, '../seeds'),
      extension: 'ts',
    },
  },
  production: {
    client: 'pg',
    connection: {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: { rejectUnauthorized: true },
    },
    pool: { min: 2, max: 10 },
    migrations: {
      directory: path.resolve(__dirname, '../migrations'),
      extension: 'ts',
      tableName: 'knex_migrations',
    },
  },
};

export default config;
module.exports = config; // CommonJS export for Knex CLI
