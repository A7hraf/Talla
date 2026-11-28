import { z } from 'zod';

/** Wrap async route handlers so errors reach the error middleware. */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}

export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    const issue = r.error.issues[0];
    throw new HttpError(400, 'invalid_input', (issue.path.join('.') || 'input') + ': ' + issue.message);
  }
  return r.data;
}

/** Normalise Omani phone numbers to +968XXXXXXXX; keep other international numbers as digits with +. */
export function normPhone(raw) {
  const d = String(raw || '').replace(/[^\d+]/g, '').replace(/^00/, '+');
  if (/^[79]\d{7}$/.test(d)) return '+968' + d;
  if (/^968\d{8}$/.test(d)) return '+' + d;
  if (/^\+\d{8,15}$/.test(d)) return d;
  return null;
}

export function slugify(s) {
  const base = String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 32);
  return base || 'shop';
}

export const zPhone = z.string().min(6).max(20);
export const zMoney = z.coerce.number().min(0).max(10000);
