// Automatic WhatsApp messages and webhooks, triggered by events and by an hourly sweep.
import crypto from 'node:crypto';
import { one, q, id } from '../db.js';
import { config } from '../env.js';
import { waLink, whatsappReady, personalise } from './messaging.js';
import { issueCoupons } from './extras.js';
import { SEGMENTS } from './smart.js';

export const AUTOMATIONS = {
  welcome: { on: true, text: 'أهلاً {الاسم}! بطاقتك في {المحل} جاهزة. احفظها من هنا: {الرابط}' },
  reward_ready: { on: true, text: 'مبروك {الاسم}! {المكافأة} جاهزة لك في {المحل}. أظهر بطاقتك في زيارتك القادمة.' },
  thanks: { on: false, text: 'شكراً لزيارتك {الاسم}! كيف كانت؟ قيّمنا من بطاقتك: {الرابط}' },
  birthday: { on: true, text: 'كل عام وأنت بخير {الاسم}! هديتك من {المحل} أختام إضافية في زيارتك هذا الأسبوع.' },
  win_back: { on: false, text: 'اشتقنا لك {الاسم}! عندك {النقاط} نقطة في {المحل}، وأضفنا لك كوبون خصم في بطاقتك: {الرابط}', couponPct: 15 },
  expiry: { on: true, text: 'تنبيه {الاسم}: نقاطك ({النقاط}) في {المحل} تنتهي بعد 7 أيام إن لم تزر. زيارة واحدة تجددها.' }
};

export function automationsFor(program) {
  const a = (program && program.automations) || {};
  return Object.fromEntries(Object.entries(AUTOMATIONS).map(([k, d]) => [k, { ...d, ...(a[k] || {}) }]));
}

const cardLink = (c) => (config.publicUrl || '') + '/c/' + c.card_token;

async function queue(merchant, c, kind, text, extra = {}) {
  if (!c.whatsapp_opt_in) return null;
  const body = personalise(text, c, merchant).replaceAll('{الرابط}', cardLink(c)).replaceAll('{link}', cardLink(c))
    .replaceAll('{المكافأة}', extra.reward || 'المكافأة').replaceAll('{reward}', extra.reward || 'your reward');
  let status = 'link';
  if (whatsappReady()) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${config.whatsappPhoneId}/messages`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + config.whatsappToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: String(c.phone).replace(/\D/g, ''), type: 'text', text: { body } })
      });
      status = res.ok ? 'sent' : 'failed';
    } catch { status = 'failed'; }
  }
  await q('INSERT INTO messages (id, merchant_id, customer_id, channel, body, status, link, automation) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    [id(), merchant.id, c.id, 'whatsapp', body, status, waLink(c.phone, body), kind]);
  return status;
}

async function recently(customerId, kind, days) {
  return one(`SELECT 1 FROM messages WHERE customer_id = $1 AND automation = $2 AND created_at > now() - make_interval(days => $3::int)`, [customerId, kind, days]);
}

// ---------- webhooks ----------
export async function emit(merchantId, event, data) {
  const hooks = await q('SELECT * FROM webhooks WHERE merchant_id = $1 AND active AND $2 = ANY(events)', [merchantId, event]);
  for (const h of hooks) {
    const body = JSON.stringify({ event, at: new Date().toISOString(), data });
    const sig = crypto.createHmac('sha256', h.secret).update(body).digest('hex');
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
    fetch(h.url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Talla-Event': event, 'X-Talla-Signature': 'sha256=' + sig }, body, signal: ctrl.signal })
      .then((r) => q('UPDATE webhooks SET last_status = $1, last_at = now() WHERE id = $2', [r.status, h.id]))
      .catch(() => q('UPDATE webhooks SET last_status = 0, last_at = now() WHERE id = $1', [h.id]))
      .finally(() => clearTimeout(t));
  }
}

const publicCard = (card) => ({ code: card.code, name: card.name, tier: card.tier, points: card.points, stamps: card.stamps, stampsRequired: card.stampsRequired, rewards: card.rewards, cashback: card.cashback });

/** After a member joins. Never throws: messaging must not break the main action. */
export async function afterJoin(merchantId, customerRow, card) {
  try {
    const [m, p] = await Promise.all([one('SELECT * FROM merchants WHERE id = $1', [merchantId]), one('SELECT * FROM programs WHERE merchant_id = $1', [merchantId])]);
    const a = automationsFor(p);
    if (a.welcome.on) await queue(m, customerRow, 'welcome', a.welcome.text);
    await emit(merchantId, 'customer.joined', publicCard(card));
  } catch (e) { console.error('afterJoin', e.message); }
}

/** After a visit is recorded. */
export async function afterVisit(merchantId, out, amountOmr) {
  try {
    const [m, p] = await Promise.all([one('SELECT * FROM merchants WHERE id = $1', [merchantId]), one('SELECT * FROM programs WHERE merchant_id = $1', [merchantId])]);
    const c = await one('SELECT * FROM customers WHERE id = $1', [out.card.id]);
    const a = automationsFor(p);
    if (out.result.rewardsDelta > 0 && a.reward_ready.on) await queue(m, c, 'reward_ready', a.reward_ready.text, { reward: p.reward_text });
    else if (a.thanks.on && !(await recently(c.id, 'thanks', 7))) await queue(m, c, 'thanks', a.thanks.text);
    await emit(merchantId, 'visit.recorded', { card: publicCard(out.card), amountOmr, pointsAdded: out.result.pointsDelta, rewardReady: out.result.rewardsDelta > 0 });
  } catch (e) { console.error('afterVisit', e.message); }
}

/** Hourly: birthdays today, members slipping away, points about to expire. */
export async function sweep() {
  let n = 0;
  const progs = await q('SELECT p.*, m.name AS m_name, m.id AS m_id FROM programs p JOIN merchants m ON m.id = p.merchant_id');
  for (const p of progs) {
    const a = automationsFor(p);
    const m = { id: p.m_id, name: p.m_name };
    if (a.birthday.on) {
      const rows = await q(`SELECT * FROM customers c WHERE c.merchant_id = $1 AND c.birthday IS NOT NULL AND c.whatsapp_opt_in
        AND to_char(c.birthday, 'MM-DD') = to_char(now() AT TIME ZONE 'Asia/Muscat', 'MM-DD') LIMIT 200`, [p.merchant_id]);
      for (const c of rows) if (!(await recently(c.id, 'birthday', 300))) { await queue(m, c, 'birthday', a.birthday.text); n++; }
    }
    if (a.win_back.on) {
      const rows = await q(`SELECT * FROM customers c WHERE c.merchant_id = $1 AND c.whatsapp_opt_in AND ${SEGMENTS.churn} LIMIT 100`, [p.merchant_id]);
      for (const c of rows) {
        if (await recently(c.id, 'win_back', 30)) continue;
        if (Number(a.win_back.couponPct) > 0) await issueCoupons(p.merchant_id, [c.id], { title: 'خصم ' + Number(a.win_back.couponPct) + '% لعودتك', kind: 'percent', value: Number(a.win_back.couponPct), days: 14, source: 'auto:win_back' });
        await queue(m, c, 'win_back', a.win_back.text); n++;
      }
    }
    if (a.expiry.on && p.points_expiry_days > 0) {
      const rows = await q(`SELECT * FROM customers c WHERE c.merchant_id = $1 AND c.whatsapp_opt_in AND c.points > 0
        AND coalesce(c.last_visit_at, c.joined_at) < now() - make_interval(days => $2::int - 7)
        AND coalesce(c.last_visit_at, c.joined_at) > now() - make_interval(days => $2::int - 6) - interval '1 day' LIMIT 200`, [p.merchant_id, p.points_expiry_days]);
      for (const c of rows) if (!(await recently(c.id, 'expiry', 20))) { await queue(m, c, 'expiry', a.expiry.text); n++; }
    }
  }
  return n;
}

// ---------- API keys ----------
const hashKey = (k) => crypto.createHash('sha256').update(k).digest('hex');
export async function createApiKey(merchantId, name) {
  const key = 'tk_live_' + crypto.randomBytes(24).toString('base64url');
  const row = await one('INSERT INTO api_keys (id, merchant_id, name, prefix, key_hash) VALUES ($1,$2,$3,$4,$5) RETURNING id, name, prefix, created_at', [id(), merchantId, name, key.slice(0, 12), hashKey(key)]);
  return { ...row, key };
}
export async function findApiKey(key) {
  if (!/^tk_live_[\w-]{20,}$/.test(key || '')) return null;
  const row = await one('SELECT * FROM api_keys WHERE key_hash = $1 AND revoked_at IS NULL', [hashKey(key)]);
  if (row) q('UPDATE api_keys SET last_used_at = now() WHERE id = $1', [row.id]).catch(() => {});
  return row;
}
