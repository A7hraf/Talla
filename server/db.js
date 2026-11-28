import './env.js';
import pg from 'pg';
import { customAlphabet } from 'nanoid';

const { Pool, types } = pg;
// NUMERIC -> JS number (money is stored with 3 decimals; values stay well inside double precision).
types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
types.setTypeParser(20, (v) => (v === null ? null : Number(v)));

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

export const pool = new Pool({
  connectionString: url,
  ssl: /sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined,
  max: Number(process.env.PG_POOL_MAX || 10)
});

export const id = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 16);
export const token = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', 24);
export const shortCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6);

export async function q(text, params = []) {
  const r = await pool.query(text, params);
  return r.rows;
}

export async function one(text, params = []) {
  const r = await pool.query(text, params);
  return r.rows[0] || null;
}

/** Run fn inside a transaction. fn receives a client with the same q/one helpers. */
export async function tx(fn) {
  const client = await pool.connect();
  const c = {
    q: async (t, p = []) => (await client.query(t, p)).rows,
    one: async (t, p = []) => (await client.query(t, p)).rows[0] || null
  };
  try {
    await client.query('BEGIN');
    const out = await fn(c);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
