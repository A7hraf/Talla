// Accounts: who may sign in, how wrong passwords are throttled, and how shops are created (by the platform admin only).
import crypto from 'node:crypto';
import { z } from 'zod';
import { one, q, tx, id } from '../db.js';
import { HttpError, slugify, normPhone } from './util.js';
import { hashPassword, checkPassword } from '../auth.js';
import { DEFAULT_TIERS } from './loyalty.js';
import { TEMPLATES, normalizeDesign } from '../../shared/design.js';
import { trDeep } from './i18n.js';

export const zUsername = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,31}$/, 'اسم المستخدم: 3 إلى 32 حرفاً إنجليزياً أو أرقاماً، ويمكن استخدام . _ -');
/** A password people can live with but that a guesser can't: 8+ characters, letters and numbers, not the username. */
export const zPassword = z.string().min(8, 'كلمة المرور 8 أحرف على الأقل').max(100)
  .refine((p) => /[A-Za-z؀-ۿ]/.test(p) && /\d/.test(p), 'كلمة المرور يجب أن تحتوي على حروف وأرقام');

const MAX_FAILS = 5, LOCK_MIN = 15;
// an unknown name still costs one bcrypt check, so response time doesn't reveal which names exist
let DUMMY = null;
const dummyHash = async () => (DUMMY ||= await hashPassword('not-a-real-password-1'));

/**
 * Checks a password against a row of users / staff / platform_admins and keeps count of failures.
 * Five wrong passwords lock the account for 15 minutes; the same message is shown for an unknown name, so names can't be probed.
 */
export async function verifyLogin(table, row, password, badMsg) {
  if (!row) { await checkPassword(password, await dummyHash()); throw new HttpError(401, 'bad_login', badMsg); }
  if (row.locked_until && new Date(row.locked_until) > new Date()) {
    const mins = Math.ceil((new Date(row.locked_until) - Date.now()) / 60000);
    throw new HttpError(429, 'locked', `محاولات خاطئة كثيرة. جرّب بعد ${mins} دقيقة.`);
  }
  const hash = row.password_hash;
  if (!hash || !(await checkPassword(password, hash))) {
    const fails = (row.failed_logins || 0) + 1;
    await q(`UPDATE ${table} SET failed_logins = $2, locked_until = $3 WHERE id = $1`, [row.id, fails >= MAX_FAILS ? 0 : fails, fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MIN * 60000) : null]);
    throw new HttpError(401, 'bad_login', fails >= MAX_FAILS ? `محاولات خاطئة كثيرة. أُقفل الحساب ${LOCK_MIN} دقيقة.` : badMsg);
  }
  if (row.failed_logins || row.locked_until) await q(`UPDATE ${table} SET failed_logins = 0, locked_until = NULL WHERE id = $1`, [row.id]);
}

/** A temporary password to hand over once: easy to read aloud, hard to guess (about 60 bits). */
export function tempPassword() {
  const A = 'abcdefghjkmnpqrstuvwxyz', D = '23456789';
  const pick = (s, n) => Array.from(crypto.randomBytes(n), (b) => s[b % s.length]).join('');
  return pick(A, 4) + '-' + pick(D, 4) + '-' + pick(A, 4);
}

const THEME_BY_TYPE = { cafe: 'cups', carwash: 'car', bakery: 'cake', restaurant: 'burger', salon: 'garden', florist: 'garden', perfume: 'perfume', juice: 'juice', gym: 'gym', other: 'house' };
// English rewards read inside a sentence ("Join and get a free drink"), so they start in lower case
const REWARD_EN = { cafe: 'a free drink', carwash: 'a free wash', bakery: 'a free piece', restaurant: 'a free meal', salon: 'a free service', florist: 'a free small bouquet', perfume: 'a gift perfume', juice: 'a free juice', gym: 'a free session', other: 'a free gift' };
const REWARD_BY_TYPE = { cafe: 'مشروب مجاني', carwash: 'غسلة مجانية', bakery: 'قطعة مجانية', restaurant: 'وجبة مجانية', salon: 'خدمة مجانية', florist: 'باقة صغيرة مجانية', perfume: 'عطر هدية', juice: 'عصير مجاني', gym: 'حصة مجانية', other: 'هدية مجانية' };
export const BUSINESS_TYPES = Object.keys(THEME_BY_TYPE);
export const BUSINESS_NAMES = { cafe: 'مقهى', carwash: 'مغسلة سيارات', bakery: 'مخبز وحلويات', restaurant: 'مطعم', salon: 'صالون', florist: 'ورود', perfume: 'عطور', juice: 'عصائر', gym: 'نادي رياضي', other: 'نشاط آخر' };
// New shops start with a premium look that suits their trade; every level gets a richer finish.
const STARTER = { cafe: ['banknote', 'cup'], carwash: ['platinum', 'car'], bakery: ['contour-sand', 'croissant'], restaurant: ['black-marble', 'chef'], salon: ['burgundy', 'scissors'],
  florist: ['white-marble', 'flower'], perfume: ['royal-black', 'perfume'], juice: ['emerald', 'juice'], gym: ['onyx', 'dumbbell'], other: ['banknote', 'star'] };
function starterDesign(type) {
  const [tpl, icon] = STARTER[type] || STARTER.other;
  const style = (tid) => ({ ...(TEMPLATES.find((t) => t.id === tid) || TEMPLATES[0]).style, stampIcon: icon });
  return { base: style(tpl), tiers: { premium: { custom: true, ...style('platinum') }, vip: { custom: true, ...style('royal-black') } } };
}

export const zNewShop = z.object({
  businessName: z.string().trim().min(2).max(60),
  businessType: z.enum(BUSINESS_TYPES).default('cafe'),
  ownerName: z.string().trim().min(2).max(60),
  ownerEmail: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(20).optional().nullable(),
  plan: z.string().trim().max(30).optional(),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,30}$/, 'رابط المحل: أحرف إنجليزية وأرقام وشرطة').optional().or(z.literal('')).nullable(),
  password: zPassword.optional().nullable(),
  requestId: z.string().max(40).optional().nullable(),
  lang: z.enum(['ar', 'en']).default('ar')
});

/** Creates a shop with its program, main branch and owner. Returns the temporary password when none was given. */
export async function createShop(b) {
  if (await one('SELECT 1 FROM users WHERE email = $1', [b.ownerEmail])) throw new HttpError(409, 'email_taken', 'هذا البريد مسجّل بالفعل لمحل آخر');
  const pass = b.password || tempPassword();
  const hash = await hashPassword(pass);
  const out = await tx(async (c) => {
    if (b.slug && await c.one('SELECT 1 FROM merchants WHERE slug = $1', [b.slug])) throw new HttpError(409, 'slug_taken', 'رابط المحل مستخدم لمحل آخر');
    let slug = b.slug || slugify(b.businessName);
    if (!/[a-z]/.test(slug)) slug = 'shop';
    while (await c.one('SELECT 1 FROM merchants WHERE slug = $1', [slug])) slug = slug.replace(/-\d+$/, '') + '-' + Math.floor(Math.random() * 9000 + 1000);
    const mid = id();
    const lang = b.lang === 'en' ? 'en' : 'ar';
    await c.q('INSERT INTO merchants (id, name, slug, business_type, logo_letter, phone, plan, lang) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [mid, b.businessName, slug, b.businessType, b.businessName.trim()[0], b.phone ? normPhone(b.phone) : null, b.plan || 'pro', lang]);
    // an English shop starts with English card labels, level names and reward text
    await c.q('INSERT INTO programs (merchant_id, theme, reward_text, tiers, design) VALUES ($1,$2,$3,$4,$5)',
      [mid, THEME_BY_TYPE[b.businessType], lang === 'en' ? REWARD_EN[b.businessType] : REWARD_BY_TYPE[b.businessType], JSON.stringify(trDeep(DEFAULT_TIERS, lang)), JSON.stringify(trDeep(normalizeDesign(starterDesign(b.businessType)), lang))]);
    await c.q('INSERT INTO branches (id, merchant_id, name) VALUES ($1,$2,$3)', [id(), mid, trDeep('الفرع الرئيسي', lang)]);
    const uid = id();
    // the owner chooses their own password at first sign-in, whoever typed this one
    await c.q('INSERT INTO users (id, merchant_id, name, email, password_hash, role, must_change) VALUES ($1,$2,$3,$4,$5,$6,true)', [uid, mid, b.ownerName, b.ownerEmail, hash, 'owner']);
    if (b.requestId) await c.q("UPDATE shop_requests SET status = 'done', merchant_id = $2 WHERE id = $1", [b.requestId, mid]);
    return { mid, uid, slug };
  });
  return { ...out, password: b.password ? null : pass };
}
