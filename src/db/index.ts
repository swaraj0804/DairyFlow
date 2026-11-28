import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';
import * as dotenv from 'dotenv';

const { Pool } = pg;

if (!process.env.VERCEL) {
  dotenv.config();
  dotenv.config({ path: '.env.local' });
}

declare global {
  var _postgresPool: pg.Pool | undefined;
  var _schemaInitializedPromise: Promise<void> | undefined;
}

const cleanEnv = (value?: string): string | undefined => {
  if (!value) return undefined;
  const trimmed = value.trim().replace(/^["']|["']$/g, '').trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

export const getDatabaseConnectionString = (): string | undefined => {
  return (
    cleanEnv(process.env.DATABASE_URL) ||
    cleanEnv(process.env.POSTGRES_URL) ||
    cleanEnv(process.env.NEON_DATABASE_URL) ||
    cleanEnv(process.env.POSTGRES_PRISMA_URL) ||
    undefined
  );
};

export const isDatabaseConfigured = (): boolean => {
  return Boolean(getDatabaseConnectionString() || cleanEnv(process.env.SQL_HOST));
};

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = getDatabaseConnectionString();
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

    if (connectionString) {
      const isLocal =
        connectionString.includes('localhost') ||
        connectionString.includes('127.0.0.1');

      global._postgresPool = new Pool({
        connectionString,
        ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
        max: isServerless ? 5 : 20,
        idleTimeoutMillis: isServerless ? 10000 : 30000,
        connectionTimeoutMillis: 10000,
        keepAlive: !isServerless,
      });
    } else if (cleanEnv(process.env.SQL_HOST)) {
      global._postgresPool = new Pool({
        host: cleanEnv(process.env.SQL_HOST),
        user: cleanEnv(process.env.SQL_USER),
        password: cleanEnv(process.env.SQL_PASSWORD),
        database: cleanEnv(process.env.SQL_DB_NAME),
        max: isServerless ? 5 : 10,
        connectionTimeoutMillis: 15000,
      });
    } else {
      global._postgresPool = new Pool({
        connectionString: '',
        max: 1,
        connectionTimeoutMillis: 5000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });

/**
 * Ensures core tables exist in PostgreSQL (helpful on first deploy to Vercel/Neon
 * if drizzle-kit push hasn't been executed manually yet).
 */
export const ensureDatabaseSchema = async (): Promise<void> => {
  if (!isDatabaseConfigured()) return;
  if (!global._schemaInitializedPromise) {
    global._schemaInitializedPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          uid VARCHAR(255) UNIQUE,
          name VARCHAR(255) NOT NULL,
          farm_name VARCHAR(255) NOT NULL,
          email VARCHAR(255),
          password VARCHAR(255),
          phone VARCHAR(20)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email);
        CREATE INDEX IF NOT EXISTS users_uid_idx ON users (uid);

        CREATE TABLE IF NOT EXISTS customers (
          id VARCHAR(50) PRIMARY KEY,
          user_id VARCHAR(255),
          first_name VARCHAR(255) NOT NULL,
          last_name VARCHAR(255) NOT NULL,
          address TEXT NOT NULL,
          phone VARCHAR(20) NOT NULL,
          email VARCHAR(255) NOT NULL,
          milk_type VARCHAR(20) NOT NULL,
          shift VARCHAR(20) NOT NULL,
          litres DOUBLE PRECISION NOT NULL DEFAULT 0,
          price DOUBLE PRECISION NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS customers_user_id_idx ON customers (user_id);

        CREATE TABLE IF NOT EXISTS daily_finance (
          id VARCHAR(100) PRIMARY KEY,
          user_id VARCHAR(255),
          date VARCHAR(20) NOT NULL,
          customer_id VARCHAR(50) NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          amount DOUBLE PRECISION NOT NULL,
          confirmed BOOLEAN NOT NULL DEFAULT FALSE
        );
        CREATE INDEX IF NOT EXISTS daily_finance_user_id_idx ON daily_finance (user_id);
        CREATE INDEX IF NOT EXISTS daily_finance_date_idx ON daily_finance (date);
        CREATE INDEX IF NOT EXISTS daily_finance_user_date_idx ON daily_finance (user_id, date);
        CREATE INDEX IF NOT EXISTS daily_finance_customer_id_idx ON daily_finance (customer_id);

        CREATE TABLE IF NOT EXISTS milk_inward (
          id VARCHAR(100) PRIMARY KEY,
          user_id VARCHAR(255),
          date VARCHAR(20) NOT NULL,
          shift VARCHAR(20) NOT NULL,
          litres DOUBLE PRECISION NOT NULL,
          temp DOUBLE PRECISION NOT NULL,
          snf DOUBLE PRECISION NOT NULL,
          rate DOUBLE PRECISION NOT NULL,
          fat DOUBLE PRECISION NOT NULL,
          total_amount DOUBLE PRECISION NOT NULL
        );
        CREATE INDEX IF NOT EXISTS milk_inward_user_id_idx ON milk_inward (user_id);
        CREATE INDEX IF NOT EXISTS milk_inward_date_idx ON milk_inward (date);
        CREATE INDEX IF NOT EXISTS milk_inward_user_date_idx ON milk_inward (user_id, date);

        CREATE TABLE IF NOT EXISTS expenses (
          id VARCHAR(100) PRIMARY KEY,
          user_id VARCHAR(255),
          date VARCHAR(20) NOT NULL,
          name VARCHAR(255) NOT NULL,
          price DOUBLE PRECISION NOT NULL
        );
        CREATE INDEX IF NOT EXISTS expenses_user_id_idx ON expenses (user_id);
        CREATE INDEX IF NOT EXISTS expenses_date_idx ON expenses (date);
        CREATE INDEX IF NOT EXISTS expenses_user_date_idx ON expenses (user_id, date);
      `);
    })().catch((err) => {
      global._schemaInitializedPromise = undefined;
      throw err;
    });
  }
  await global._schemaInitializedPromise;
};
