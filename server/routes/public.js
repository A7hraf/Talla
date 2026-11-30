// Customer-facing endpoints: join a program, view the live card, add to wallet.
import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import QRCode from 'qrcode';
import { one, q, id } from '../db.js';
import { ah, parse, HttpError, normPhone } from '../lib/util.js';
import { getProgram, cardView, createCustomer } from '../lib/cards.js';
import { buildApplePass, googleSaveLink, appleReady, googleReady } from '../lib/wallet.js';
import { config } from '../env.js';
import { getAsset } from '../lib/assets.js';
import { stripPng } from '../lib/render.js';
import { styleFor } from '../../shared/design.js';
import { sortedTiers, metricOf, TIER_METRICS } from '../lib/loyalty.js';
import { listRewards, activeCoupons, couponLabel, expiryWarning } from '../lib/extras.js';
import { afterJoin } from '../lib/automations.js';

const r = Router();
const joinLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const base = (req) => config.publicUrl || (req.protocol + '://' + req.get('host'));

const levelsOf = (p) => ({ metric: metricOf(p), unit: TIER_METRICS[metricOf(p)].unit, label: TIER_METRICS[metricOf(p)].label,
  list: sortedTiers(p.tiers).map((t) => ({ key: t.key, name: t.name, min: Number(t.minPoints), multiplier: Number(t.multiplier), stampsRequired: t.stampsRequired || p.stamps_required, cashbackPct: t.cashbackPct ?? null, perk: t.perk || null })) });

const publicMerchant = (m, p) => ({ name: m.name, slug: m.slug, logoLetter: m.logo_letter, logoColor: m.logo_color, businessType: m.business_type,
  logoUrl: p && p.designN.logoAssetId ? '/api/public/asset/' + p.designN.logoAssetId : null, logoText: p ? p.designN.logoText : '', info: m.info || {} });

r.get('/asset/:id', ah(async (req, res) => {
  const a = await getAsset(req.params.id);
  if (!a) throw new HttpError(404, 'not_found');
  res.set({ 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(a.data);
}));

r.get('/merchant/:slug', ah(async (req, res) => {
  const m = await one('SELECT * FROM merchants WHERE slug = $1', [req.params.slug.toLowerCase()]);
  if (!m) throw new HttpError(404, 'not_found', 'هذا البرنامج غير موجود');
  const p = await getProgram(m.id);
  res.json({ merchant: publicMerchant(m, p), design: { fields: p.designN.fields, logoAssetId: p.designN.logoAssetId, canvas: p.designN.canvas }, levels: levelsOf(p), style: styleFor(p.designN, 'regular'), program: { referralStamps: p.referral_stamps, birthdayStamps: p.birthday_stamps, theme: p.theme, color: p.color, rewardText: p.reward_text, stampsRequired: p.stamps_required, pointsPerOmr: p.points_per_omr, welcomeStamps: p.welcome_stamps, strip: cardView({ tier: 'regular', lifetime_points: 0, stamps: 0, rewards: 0, points: 0, cashback: 0, total_spent: 0 }, p).strip } });
}));

const requestLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
/** A shop asks to join Talla; the platform admin reviews it and creates the account. */
r.post('/shop-request', requestLimiter, ah(async (req, res) => {
  const b = parse(z.object({ businessName: z.string().trim().min(2).max(60), businessType: z.string().max(20).optional().nullable(), name: z.string().trim().min(2).max(60),
    phone: z.string().trim().min(6).max(20), email: z.string().trim().toLowerCase().email().optional().or(z.literal('')).nullable(), note: z.string().trim().max(500).optional().nullable(),
    website: z.string().max(0).optional() }), req.body); // website: a honeypot field people never see
  await one('INSERT INTO shop_requests (id, business_name, business_type, name, phone, email, note) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
    [id(), b.businessName, b.businessType || null, b.name, normPhone(b.phone) || b.phone, b.email || null, b.note || null]);
  res.status(201).json({ ok: true });
}));

r.post('/join/:slug', joinLimiter, ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), phone: z.string(), birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(), whatsappOptIn: z.boolean().default(true), ref: z.string().trim().max(12).optional().nullable() }), req.body);
  const m = await one('SELECT * FROM merchants WHERE slug = $1', [req.params.slug.toLowerCase()]);
  if (!m) throw new HttpError(404, 'not_found');
  const phone = normPhone(b.phone);
  if (!phone) throw new HttpError(400, 'bad_phone', 'اكتب رقم هاتف صحيح، مثل 9123 4567');
  // An existing member's card is not handed to whoever types their number; the cashier can show it.
  if (await one('SELECT 1 FROM customers WHERE merchant_id=$1 AND phone=$2', [m.id, phone])) throw new HttpError(409, 'already_member', 'أنت عضو بالفعل. اطلب من الكاشير إظهار بطاقتك برقم هاتفك.');
  const c = await createCustomer(m.id, { name: b.name, phone, birthday: b.birthday || null, source: 'link', whatsappOptIn: b.whatsappOptIn, ref: b.ref || null });
  afterJoin(m.id, c, cardView(c, await getProgram(m.id)));
  res.status(201).json({ cardToken: c.card_token });
}));

r.get('/card/:token', ah(async (req, res) => {
  const c = await one('SELECT * FROM customers WHERE card_token = $1', [req.params.token]);
  if (!c) throw new HttpError(404, 'not_found', 'البطاقة غير موجودة');
  const m = await one('SELECT * FROM merchants WHERE id = $1', [c.merchant_id]);
  const p = await getProgram(m.id);
  const history = await q(`SELECT type, created_at, points_delta, stamps_delta, rewards_delta, discount_omr, amount_omr FROM transactions WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 8`, [c.id]);
  const branches = await q('SELECT name, address FROM branches WHERE merchant_id=$1 AND active', [m.id]);
  const card = cardView(c, p);
  delete card.phone;
  // Ask for a rating on the latest visit in the last 3 days, if it hasn't been rated.
  const ask = p.feedback_enabled ? await one(
    `SELECT t.id, t.created_at, b.name AS branch_name FROM transactions t LEFT JOIN branches b ON b.id = t.branch_id
     WHERE t.customer_id = $1 AND t.type IN ('visit','purchase') AND t.created_at > now() - interval '3 days'
       AND NOT EXISTS (SELECT 1 FROM feedback f WHERE f.transaction_id = t.id)
       AND NOT EXISTS (SELECT 1 FROM feedback f WHERE f.customer_id = t.customer_id AND f.created_at > t.created_at)
     ORDER BY t.created_at DESC LIMIT 1`, [c.id]) : null;
  const referrals = await one('SELECT count(*)::int AS joined, count(*) FILTER (WHERE referral_paid)::int AS paid FROM customers WHERE referred_by = $1', [c.id]);
  res.json({ merchant: publicMerchant(m, p), design: { fields: p.designN.fields, logoAssetId: p.designN.logoAssetId, canvas: p.designN.canvas }, levels: levelsOf(p), card, theme: p.theme, color: p.color, history, branches, wallet: { apple: appleReady(), google: googleReady() },
    feedbackAsk: ask ? { transactionId: ask.id, at: ask.created_at, branchName: ask.branch_name } : null,
    referral: { stamps: p.referral_stamps, link: base(req) + '/j/' + m.slug + '?ref=' + c.referral_code, joined: referrals.joined, paid: referrals.paid },
    birthdayStamps: p.birthday_stamps,
    rewardsMenu: (await listRewards(m.id, true)).map((x) => ({ id: x.id, name: x.name, description: x.description, points: x.points, icon: x.icon })),
    coupons: (await activeCoupons(c.id)).map((x) => ({ ...x, label: couponLabel(x) })),
    pointsExpireInDays: expiryWarning(p, c),
    challenge: await challengeProgress(p, c) });
}));

async function challengeProgress(p, c) {
  const ch = p.challenge || {};
  if (!ch.active) return null;
  const n = await one(`SELECT count(*)::int AS n FROM transactions WHERE customer_id = $1 AND type IN ('visit','purchase') AND NOT flagged AND created_at > now() - make_interval(days => $2::int)`, [c.id, ch.days]);
  const won = await one(`SELECT 1 FROM transactions WHERE customer_id = $1 AND type = 'challenge_bonus' AND created_at > now() - make_interval(days => $2::int)`, [c.id, ch.days]);
  return { visits: ch.visits, days: ch.days, bonus: ch.bonus, done: Math.min(n.n, ch.visits), won: Boolean(won) };
}

const feedbackLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
r.post('/card/:token/feedback', feedbackLimiter, ah(async (req, res) => {
  const b = parse(z.object({ transactionId: z.string().max(40), rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().max(400).optional().nullable() }), req.body);
  const c = await one('SELECT id, merchant_id FROM customers WHERE card_token = $1', [req.params.token]);
  if (!c) throw new HttpError(404, 'not_found');
  const t = await one(`SELECT * FROM transactions WHERE id = $1 AND customer_id = $2 AND type IN ('visit','purchase')`, [b.transactionId, c.id]);
  if (!t) throw new HttpError(404, 'not_found', 'الزيارة غير موجودة');
  const done = await one('SELECT 1 FROM feedback WHERE transaction_id = $1', [t.id]);
  if (done) throw new HttpError(409, 'already_rated', 'شكراً، قيّمت هذه الزيارة من قبل');
  await one('INSERT INTO feedback (id, merchant_id, customer_id, transaction_id, branch_id, staff_id, rating, comment) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
    [id(), c.merchant_id, c.id, t.id, t.branch_id, t.staff_id, b.rating, b.comment || null]);
  res.status(201).json({ ok: true });
}));

r.get('/card/:token/strip.png', ah(async (req, res) => {
  const c = await one('SELECT * FROM customers WHERE card_token = $1', [req.params.token]);
  if (!c) throw new HttpError(404, 'not_found');
  const p = await getProgram(c.merchant_id);
  const card = cardView(c, p);
  const png = await stripPng(card.style, { stamps: card.stamps, required: card.stampsRequired, rewards: card.rewards, index: card.stripIndex }, 1125, { logoAssetId: p.designN.logoAssetId });
  res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' }).send(png);
}));

r.get('/card/:token/qr.svg', ah(async (req, res) => {
  const c = await one('SELECT code FROM customers WHERE card_token = $1', [req.params.token]);
  if (!c) throw new HttpError(404, 'not_found');
  res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(await QRCode.toString(c.code, { type: 'svg', margin: 1, color: { dark: '#10312F', light: '#FFFFFF' } }));
}));

r.get('/join-qr/:slug.svg', ah(async (req, res) => {
  const m = await one('SELECT slug FROM merchants WHERE slug = $1', [req.params.slug.toLowerCase()]);
  if (!m) throw new HttpError(404, 'not_found');
  res.type('image/svg+xml').send(await QRCode.toString(base(req) + '/j/' + m.slug, { type: 'svg', margin: 1, color: { dark: '#10312F', light: '#FFFFFF' } }));
}));

async function loadForWallet(token) {
  const c = await one('SELECT * FROM customers WHERE card_token = $1', [token]);
  if (!c) throw new HttpError(404, 'not_found');
  const m = await one('SELECT * FROM merchants WHERE id = $1', [c.merchant_id]);
  const p = await getProgram(m.id);
  const branches = await q('SELECT * FROM branches WHERE merchant_id=$1', [m.id]);
  return { merchant: m, card: cardView(c, p), branches, design: p.designN };
}

r.get('/wallet/apple/:token', ah(async (req, res) => {
  if (!appleReady()) throw new HttpError(501, 'apple_not_configured', 'إضافة البطاقة إلى Apple Wallet ستتوفر قريباً. استخدم هذه الصفحة كبطاقتك الآن.');
  const data = await loadForWallet(req.params.token);
  const buf = await buildApplePass({ ...data, baseUrl: base(req) });
  res.set({ 'Content-Type': 'application/vnd.apple.pkpass', 'Content-Disposition': 'attachment; filename="talla.pkpass"' }).send(buf);
}));

r.get('/wallet/google/:token', ah(async (req, res) => {
  if (!googleReady()) throw new HttpError(501, 'google_not_configured', 'إضافة البطاقة إلى Google Wallet ستتوفر قريباً. استخدم هذه الصفحة كبطاقتك الآن.');
  const data = await loadForWallet(req.params.token);
  res.redirect(googleSaveLink({ ...data, baseUrl: base(req) }));
}));

export default r;
