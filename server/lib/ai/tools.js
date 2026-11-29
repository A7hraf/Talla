// What the assistant can look up or do. Rules that keep it safe:
// - No tool takes a shop id: the shop always comes from the signed-in session (ctx.merchantId).
// - Each tool states the AI capability, the people and the staff permission it needs; the list the model
//   sees is filtered by them, and they are checked again before anything runs.
// - Tools that change data never run straight away: they become an action the person confirms.
import { q, one } from '../../db.js';
import { dashboard, insights } from '../analytics.js';
import { report, goalsProgress } from '../reports.js';
import { findCustomer, cardView, getProgram, recentTransactions, recordVisit, adjustCustomer, createCustomer, redeemReward } from '../cards.js';
import { normPhone } from '../util.js';
import { afterJoin, afterVisit } from '../automations.js';
import { issueCoupons } from '../extras.js';
import { segmentSql, SEGMENTS } from '../smart.js';
import { searchHelp } from './help.js';
import { shopUsage, shopEntitlements, forgetShop, adminAudit, getPlans } from '../platform.js';
import { sortedTiers } from '../loyalty.js';

const SEG_NAMES = { all: 'كل العملاء', premium: 'المستويات العليا', at_risk: 'لم يزوروا منذ 30 يوماً', new: 'انضموا خلال 30 يوماً', rewards: 'لديهم مكافأة لم تُصرف', churn: 'معرّضون للانقطاع',
  loyal: 'الأوفياء', big: 'الأعلى صرفاً', birthday: 'عيد ميلادهم قريب', inactive_new: 'انضموا ولم يزوروا' };
const mask = (p) => (p ? p.slice(0, 4) + '••••' + p.slice(-3) : null);
const r3 = (n) => Math.round(Number(n || 0) * 1000) / 1000;

/** Minimal JSON-schema check for tool arguments (strings, numbers, integers, booleans, enums). */
export function validateArgs(schema, args) {
  const out = {}, a = args && typeof args === 'object' ? args : {};
  for (const [k, p] of Object.entries(schema.properties || {})) {
    let v = a[k];
    if (v === undefined || v === null || v === '') {
      if ((schema.required || []).includes(k)) throw new Error('missing ' + k);
      if (p.default !== undefined) out[k] = p.default;
      continue;
    }
    if (p.type === 'string') { v = String(v).trim(); if (p.enum && !p.enum.includes(v)) throw new Error('bad ' + k); if (p.maxLength) v = v.slice(0, p.maxLength); }
    else if (p.type === 'number' || p.type === 'integer') { v = Number(v); if (!Number.isFinite(v)) throw new Error('bad ' + k); if (p.type === 'integer') v = Math.round(v); if (p.minimum !== undefined && v < p.minimum) throw new Error(k + ' too small'); if (p.maximum !== undefined && v > p.maximum) throw new Error(k + ' too big'); }
    else if (p.type === 'boolean') v = v === true || v === 'true';
    out[k] = v;
  }
  return out;
}

const S = (props, required = []) => ({ type: 'object', properties: props, required });
const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const int = (description, minimum, maximum, def) => ({ type: 'integer', description, minimum, maximum, ...(def !== undefined ? { default: def } : {}) });
const num = (description, minimum, maximum, def) => ({ type: 'number', description, minimum, maximum, ...(def !== undefined ? { default: def } : {}) });

const OWNERS = ['owner', 'manager'];
async function customerRow(ctx, ref) {
  const c = await findCustomer(ctx.merchantId, ref);
  if (!c) throw new Error('لم أجد عميلاً بهذا الرمز أو الرقم في محلك');
  return c;
}

/**
 * who: owner / manager (console users), staff (cashier screen), admin (platform owner).
 * cap: AI capability the shop must have. perm: staff permission needed (when the caller is staff). feature: shop feature needed.
 */
export const TOOLS = {
  // ---------------- everyone ----------------
  search_help: { who: ['owner', 'manager', 'staff', 'admin'], cap: 'howto', desc: 'ابحث في دليل استخدام طلّة عن طريقة تنفيذ شيء في النظام.',
    params: S({ query: str('ما الذي يريد المستخدم معرفته', { maxLength: 120 }) }, ['query']), run: async (ctx, a) => ({ results: searchHelp(a.query) }) },
  program_rules: { who: ['owner', 'manager', 'staff'], cap: 'howto', desc: 'قواعد برنامج الولاء في هذا المحل: عدد الأختام، المكافأة، النقاط، الكاش باك، المستويات.',
    params: S({}), run: async (ctx) => {
      const p = await getProgram(ctx.merchantId);
      return { reward: p.reward_text, stampsRequired: p.stamps_required, pointsPerOmr: p.points_per_omr, redeem: { points: p.redeem_points, omr: Number(p.redeem_value) }, cashbackPct: Number(p.cashback_pct),
        welcomeStamps: p.welcome_stamps, birthdayStamps: p.birthday_stamps, referralStamps: p.referral_stamps, levelsBy: p.tier_metric,
        levels: sortedTiers(p.tiers).map((t) => ({ name: t.name, from: Number(t.minPoints), multiplier: t.multiplier, perk: t.perk || null })) };
    } },
  // ---------------- shop numbers ----------------
  shop_overview: { who: OWNERS, cap: 'insights', desc: 'أرقام المحل لفترة: الزيارات، المبيعات، الأعضاء الجدد، العائدون، المكافآت، الفروع.',
    params: S({ days: int('عدد الأيام', 1, 365, 30) }), run: async (ctx, a) => {
      const d = await dashboard(ctx.merchantId, a.days);
      return { days: a.days, kpis: d.kpis, segments: d.segments, tiers: d.tiers, branches: (d.branches || []).map((b) => ({ name: b.name, visits: b.visits, sales: b.sales, flagged: b.flagged })) };
    } },
  program_report: { who: OWNERS, cap: 'insights', feature: 'reports', desc: 'تقرير أداء البرنامج: العائد مقابل تكلفة المكافآت، نسبة الاستبدال، نسبة العودة، الفروع، الموظفون، المستويات، أفضل العملاء.',
    params: S({ days: int('عدد الأيام', 7, 365, 90) }), run: async (ctx, a) => {
      const r = await report(ctx.merchantId, { days: a.days });
      return { days: r.days, roi: r.roi, redemption: r.redemption, members: r.members, liability: r.liability, branches: r.branches.map((b) => ({ name: b.name, visits: b.visits, sales: b.sales, repeatRate: b.repeatRate, rating: b.rating, flagged: b.flagged })),
        staff: ctx.role === 'owner' ? r.staff.map((s) => ({ name: s.name, visits: s.visits, sales: s.sales, rating: s.rating, flagged: s.flagged, undos: s.undos })) : undefined,
        levels: r.levels, topCustomers: r.top.slice(0, 5).map((c) => ({ name: c.name, visits: c.visits, spent: c.spent })), busiestDays: r.weekday, goals: await goalsProgress(ctx.merchantId) };
    } },
  segments: { who: OWNERS, cap: 'insights', desc: 'عدد العملاء في كل فئة (غائبون، جدد، أوفياء، معرّضون للانقطاع، عيد ميلادهم قريب…).',
    params: S({}), run: async (ctx) => {
      const out = {};
      for (const k of Object.keys(SEGMENTS)) { const s = segmentSql(k); out[k] = { name: SEG_NAMES[k], count: (await one(`SELECT count(*)::int AS n FROM customers c WHERE c.merchant_id = $1 AND ${s.sql}`, [ctx.merchantId, ...s.params])).n }; }
      return out;
    } },
  recommendations: { who: OWNERS, cap: 'recommend', desc: 'اقتراحات مبنية على بيانات المحل لزيادة العودة والمبيعات.',
    params: S({}), run: async (ctx) => ({ suggestions: (await insights(ctx.merchantId)).map((i) => ({ title: i.title, why: i.body, audience: i.action && i.action.audience })) }) },
  my_shift: { who: ['owner', 'manager', 'staff'], cap: 'insights', perm: 'shift', desc: 'ملخص وردية الموظف اليوم (أو المحل كله لصاحب المحل): الزيارات، المبيعات، المكافآت.',
    params: S({}), run: async (ctx) => {
      const sid = ctx.kind === 'staff' ? ctx.id : null;
      return one(`SELECT count(*) FILTER (WHERE type IN ('visit','purchase'))::int AS visits, coalesce(sum(amount_omr),0)::float AS sales,
          count(*) FILTER (WHERE type IN ('reward_redeem','catalog_redeem','coupon_redeem'))::int AS rewards, count(DISTINCT customer_id)::int AS customers
        FROM transactions WHERE merchant_id = $1 AND (created_at AT TIME ZONE 'Asia/Muscat')::date = (now() AT TIME ZONE 'Asia/Muscat')::date AND ($2::text IS NULL OR staff_id = $2)`, [ctx.merchantId, sid]);
    } },
  branch_week: { who: ['staff'], cap: 'insights', perm: 'branchStats', desc: 'أرقام فرع الموظف في آخر 7 أيام.',
    params: S({}), run: async (ctx) => one(`SELECT count(*) FILTER (WHERE type IN ('visit','purchase'))::int AS visits, coalesce(sum(amount_omr),0)::float AS sales, count(DISTINCT customer_id)::int AS customers
        FROM transactions WHERE merchant_id = $1 AND created_at > now() - interval '7 days' AND ($2::text IS NULL OR branch_id = $2)`, [ctx.merchantId, ctx.branchId || null]) },
  // ---------------- customers ----------------
  find_customers: { who: ['owner', 'manager', 'staff'], cap: 'customers', perm: 'history', desc: 'ابحث عن عملاء بالاسم أو الهاتف، أو اعرض فئة منهم.',
    params: S({ query: str('اسم أو رقم هاتف (اختياري)', { maxLength: 40 }), segment: str('فئة (اختياري)', { enum: Object.keys(SEGMENTS) }), limit: int('العدد', 1, 25, 10) }),
    run: async (ctx, a) => {
      const seg = segmentSql(a.segment || 'all');
      const like = a.query ? '%' + a.query.replace(/[%_]/g, '') + '%' : null;
      const rows = await q(`SELECT c.name, c.code, c.phone, c.tier, c.visits, c.points, c.stamps, c.rewards, c.total_spent::float AS spent, c.last_visit_at FROM customers c
        WHERE c.merchant_id = $1 AND ${seg.sql} AND ($${seg.params.length + 2}::text IS NULL OR c.name ILIKE $${seg.params.length + 2} OR c.phone LIKE $${seg.params.length + 2} OR c.code ILIKE $${seg.params.length + 2})
        ORDER BY c.last_visit_at DESC NULLS LAST LIMIT ${a.limit}`, [ctx.merchantId, ...seg.params, like]);
      return { count: rows.length, customers: rows.map((c) => ({ ...c, phone: ctx.canPhone ? c.phone : mask(c.phone) })) };
    } },
  customer_details: { who: ['owner', 'manager', 'staff'], cap: 'customers', perm: 'history', desc: 'تفاصيل عميل واحد وآخر عملياته، برمز بطاقته أو رقم هاتفه.',
    params: S({ ref: str('رمز البطاقة أو رقم الهاتف', { maxLength: 30 }) }, ['ref']), run: async (ctx, a) => {
      const c = await customerRow(ctx, a.ref); const v = cardView(c, await getProgram(ctx.merchantId));
      return { name: v.name, code: v.code, phone: ctx.canPhone ? v.phone : mask(v.phone), level: v.tierName, stamps: v.stamps + '/' + v.stampsRequired, rewardsReady: v.rewards, points: v.points, cashback: v.cashback, visits: c.visits,
        spent: r3(c.total_spent), lastVisit: c.last_visit_at, nextLevel: v.nextTier ? { name: v.nextTier.name, remaining: v.nextTier.remaining, unit: v.nextTier.unit } : null,
        recent: (await recentTransactions(ctx.merchantId, c.id, 5)).map((t) => ({ type: t.type, at: t.created_at, amount: t.amount_omr, stamps: t.stamps_delta, points: t.points_delta })) };
    } },
  // ---------------- actions (confirmed by the person first) ----------------
  record_visit: { who: ['owner', 'manager', 'staff'], cap: 'actions', perm: 'visit', write: true, desc: 'سجّل زيارة لعميل (ختم ونقاط) بمبلغ الفاتورة.',
    params: S({ ref: str('رمز البطاقة أو رقم الهاتف', { maxLength: 30 }), amountOmr: num('مبلغ الفاتورة بالريال', 0, 10000, 0) }, ['ref']),
    summary: async (ctx, a) => { const c = await customerRow(ctx, a.ref); return { text: `تسجيل زيارة لـ ${c.name} (${c.code})` + (a.amountOmr ? ` بفاتورة ${r3(a.amountOmr)} ر.ع` : ''), args: { ...a, customerId: c.id } }; },
    run: async (ctx, a) => { const r = await recordVisit(ctx.merchantId, { customerId: a.customerId, amountOmr: a.amountOmr, staffId: ctx.kind === 'staff' ? ctx.id : null, branchId: ctx.branchId || null }); afterVisit(ctx.merchantId, r, a.amountOmr); return { done: true, stamps: r.card.stamps, rewards: r.card.rewards, points: r.card.points }; } },
  add_customer: { who: ['owner', 'manager', 'staff'], cap: 'actions', perm: 'register', write: true, desc: 'سجّل عميلاً جديداً في برنامج الولاء باسمه ورقم هاتفه.',
    params: S({ name: str('اسم العميل', { maxLength: 60 }), phone: str('رقم الهاتف', { maxLength: 20 }) }, ['name', 'phone']),
    summary: async (ctx, a) => {
      const phone = normPhone(a.phone); if (!phone) throw new Error('رقم الهاتف غير صحيح');
      if (String(a.name).trim().length < 2) throw new Error('الاسم قصير جداً');
      if (await one('SELECT 1 FROM customers WHERE merchant_id=$1 AND phone=$2', [ctx.merchantId, phone])) throw new Error('هذا الرقم مسجّل بالفعل في محلك');
      return { text: `تسجيل عميل جديد: ${a.name} (${ctx.canPhone === false ? '••••' + phone.slice(-3) : phone})`, args: { name: String(a.name).trim(), phone } };
    },
    run: async (ctx, a) => {
      if (await one('SELECT 1 FROM customers WHERE merchant_id=$1 AND phone=$2', [ctx.merchantId, a.phone])) throw new Error('هذا الرقم مسجّل بالفعل في محلك');
      const c = await createCustomer(ctx.merchantId, { name: a.name, phone: a.phone, source: 'counter' });
      const card = cardView(c, await getProgram(ctx.merchantId)); afterJoin(ctx.merchantId, c, card);
      return { done: true, code: card.code, name: card.name, stamps: card.stamps };
    } },
  redeem_reward: { who: ['owner', 'manager', 'staff'], cap: 'actions', perm: 'redeemReward', write: true, desc: 'اصرف مكافأة البطاقة الجاهزة لعميل.',
    params: S({ ref: str('رمز البطاقة أو رقم الهاتف', { maxLength: 30 }) }, ['ref']),
    summary: async (ctx, a) => {
      const c = await customerRow(ctx, a.ref);
      if (!(c.rewards > 0)) throw new Error(`${c.name} ليس لديه مكافأة جاهزة بعد`);
      return { text: `صرف مكافأة لـ ${c.name} (${c.code})`, args: { customerId: c.id } };
    },
    run: async (ctx, a) => { const r = await redeemReward(ctx.merchantId, { customerId: a.customerId, staffId: ctx.kind === 'staff' ? ctx.id : null, branchId: ctx.branchId || null }); return { done: true, rewardsLeft: r.card.rewards }; } },
  create_coupon: { who: OWNERS, cap: 'actions', feature: 'coupons', ownerOnly: true, write: true, desc: 'أنشئ كوبون خصم لفئة من العملاء.',
    params: S({ title: str('اسم الكوبون', { maxLength: 50 }), kind: str('نوعه', { enum: ['percent', 'amount', 'item'] }), value: num('قيمة الخصم (نسبة أو ريال، 0 لمنتج مجاني)', 0, 1000, 0),
      minBill: num('أقل فاتورة', 0, 1000, 0), days: int('مدة الصلاحية بالأيام', 1, 365, 14), segment: str('الفئة', { enum: Object.keys(SEGMENTS) }) }, ['title', 'kind', 'segment']),
    summary: async (ctx, a) => {
      if ((a.kind === 'percent' && (a.value <= 0 || a.value > 100)) || (a.kind === 'amount' && a.value <= 0)) throw new Error('قيمة الخصم غير صحيحة');
      const s = segmentSql(a.segment); const n = (await one(`SELECT count(*)::int AS n FROM customers c WHERE c.merchant_id = $1 AND ${s.sql}`, [ctx.merchantId, ...s.params])).n;
      if (!n) throw new Error('لا يوجد عملاء في هذه الفئة');
      const what = a.kind === 'percent' ? `خصم ${a.value}%` : a.kind === 'amount' ? `خصم ${r3(a.value)} ر.ع` : 'منتج مجاني';
      return { text: `إنشاء كوبون «${a.title}» (${what}) لـ ${n} عميل من فئة «${SEG_NAMES[a.segment]}»، صالح ${a.days} يوماً`, args: a };
    },
    run: async (ctx, a) => {
      const s = segmentSql(a.segment); const ids = (await q(`SELECT c.id FROM customers c WHERE c.merchant_id = $1 AND ${s.sql}`, [ctx.merchantId, ...s.params])).map((x) => x.id);
      const r = await issueCoupons(ctx.merchantId, ids, { title: a.title, kind: a.kind, value: a.value, minBill: a.minBill, days: a.days, source: 'ai:' + a.segment });
      return { done: true, issued: r.issued ?? ids.length };
    } },
  adjust_balance: { who: OWNERS, cap: 'actions', ownerOnly: true, write: true, desc: 'عدّل رصيد عميل (أختام أو نقاط) مع سبب.',
    params: S({ ref: str('رمز البطاقة أو رقم الهاتف', { maxLength: 30 }), stamps: int('أختام (+ أو -)', -20, 20, 0), points: int('نقاط (+ أو -)', -100000, 100000, 0), note: str('السبب', { maxLength: 120 }) }, ['ref', 'note']),
    summary: async (ctx, a) => { const c = await customerRow(ctx, a.ref); if (!a.stamps && !a.points) throw new Error('لا يوجد تعديل'); return { text: `تعديل رصيد ${c.name}: ${a.stamps ? (a.stamps > 0 ? '+' : '') + a.stamps + ' ختم ' : ''}${a.points ? (a.points > 0 ? '+' : '') + a.points + ' نقطة ' : ''}— السبب: ${a.note}`, args: { ...a, customerId: c.id } }; },
    run: async (ctx, a) => { await adjustCustomer(ctx.merchantId, { customerId: a.customerId, stamps: a.stamps, points: a.points, note: 'المساعد: ' + a.note }); return { done: true }; } },
  set_goals: { who: OWNERS, cap: 'actions', feature: 'reports', ownerOnly: true, write: true, desc: 'حدّد أهداف هذا الشهر (أعضاء جدد، زيارات، مبيعات).',
    params: S({ members: int('أعضاء جدد', 0, 1000000, 0), visits: int('زيارات', 0, 10000000, 0), sales: num('مبيعات بالريال', 0, 100000000, 0) }),
    summary: async (ctx, a) => ({ text: `ضبط أهداف الشهر: ${a.members} عضو جديد، ${a.visits} زيارة، ${r3(a.sales)} ر.ع مبيعات`, args: a }),
    run: async (ctx, a) => { await q('UPDATE merchants SET goals = $1 WHERE id = $2', [JSON.stringify(a), ctx.merchantId]); return { done: true }; } },

  // ---------------- platform owner only ----------------
  platform_overview: { who: ['admin'], desc: 'أرقام المنصة كلها: المحلات، الأعضاء، الزيارات، المبيعات، استخدام المساعد.',
    params: S({ days: int('عدد الأيام', 1, 365, 30) }), run: async (ctx, a) => one(`SELECT (SELECT count(*)::int FROM merchants) AS shops,
        (SELECT count(*)::int FROM merchants WHERE status = 'suspended') AS suspended,
        (SELECT count(*)::int FROM merchants WHERE created_at > now() - make_interval(days => $1::int)) AS new_shops,
        (SELECT count(*)::int FROM customers) AS members,
        (SELECT count(*)::int FROM transactions WHERE type IN ('visit','purchase') AND created_at > now() - make_interval(days => $1::int)) AS visits,
        (SELECT coalesce(sum(amount_omr),0)::float FROM transactions WHERE created_at > now() - make_interval(days => $1::int)) AS sales,
        (SELECT coalesce(sum(messages),0)::int FROM ai_usage WHERE month = to_char(now(), 'YYYY-MM')) AS ai_messages_this_month`, [a.days]) },
  list_shops: { who: ['admin'], desc: 'قائمة المحلات مع باقتها ونشاطها، مع بحث اختياري بالاسم.',
    params: S({ query: str('جزء من اسم المحل', { maxLength: 40 }), limit: int('العدد', 1, 50, 15) }), run: async (ctx, a) => ({ shops: await q(`SELECT m.name, m.slug, m.plan, m.status, m.business_type,
        (SELECT count(*)::int FROM customers c WHERE c.merchant_id = m.id) AS members,
        (SELECT count(*)::int FROM transactions t WHERE t.merchant_id = m.id AND t.created_at > now() - interval '30 days') AS activity_30d
      FROM merchants m WHERE ($1::text IS NULL OR m.name ILIKE $1 OR m.slug ILIKE $1) ORDER BY activity_30d DESC LIMIT ${a.limit}`, [a.query ? '%' + a.query.replace(/[%_]/g, '') + '%' : null]) }) },
  shop_details: { who: ['admin'], desc: 'تفاصيل محل واحد (باقته، حدوده، استخدامه) باسمه المختصر slug.',
    params: S({ slug: str('الاسم المختصر للمحل', { maxLength: 60 }) }, ['slug']), run: async (ctx, a) => {
      const m = await one('SELECT id, name, slug, plan, status, business_type, created_at FROM merchants WHERE slug = $1', [a.slug]);
      if (!m) throw new Error('لا يوجد محل بهذا الاسم المختصر');
      const e = await shopEntitlements(m.id);
      return { ...m, id: undefined, features: e.features, limits: e.limits, ai: e.ai, usage: await shopUsage(m.id) };
    } },
  set_shop_status: { who: ['admin'], write: true, desc: 'أوقف محلاً مؤقتاً أو أعد تفعيله.',
    params: S({ slug: str('الاسم المختصر', { maxLength: 60 }), status: str('الحالة', { enum: ['active', 'suspended'] }) }, ['slug', 'status']),
    summary: async (ctx, a) => { const m = await one('SELECT id, name FROM merchants WHERE slug = $1', [a.slug]); if (!m) throw new Error('لا يوجد محل بهذا الاسم'); return { text: (a.status === 'suspended' ? 'إيقاف' : 'إعادة تفعيل') + ' محل ' + m.name, args: { ...a, merchantId: m.id } }; },
    run: async (ctx, a) => { await q('UPDATE merchants SET status = $1 WHERE id = $2', [a.status, a.merchantId]); forgetShop(a.merchantId); await adminAudit({ id: ctx.id, name: ctx.name }, 'status:' + a.status, a.merchantId, { via: 'ai' }); return { done: true }; } },
  set_shop_plan: { who: ['admin'], write: true, desc: 'غيّر باقة محل (basic / pro / business).',
    params: S({ slug: str('الاسم المختصر', { maxLength: 60 }), plan: str('الباقة', { enum: ['basic', 'pro', 'business'] }) }, ['slug', 'plan']),
    summary: async (ctx, a) => { const m = await one('SELECT id, name, plan FROM merchants WHERE slug = $1', [a.slug]); if (!m) throw new Error('لا يوجد محل بهذا الاسم'); const P = await getPlans(); return { text: `نقل ${m.name} من باقة «${(P[m.plan] || {}).name || m.plan}» إلى «${P[a.plan].name}»`, args: { ...a, merchantId: m.id } }; },
    run: async (ctx, a) => { await q('UPDATE merchants SET plan = $1 WHERE id = $2', [a.plan, a.merchantId]); forgetShop(a.merchantId); await adminAudit({ id: ctx.id, name: ctx.name }, 'plan:' + a.plan, a.merchantId, { via: 'ai' }); return { done: true }; } }
};

/** Tools this person may use right now (the model only ever sees these). */
export function toolsFor(ctx) {
  return Object.entries(TOOLS).filter(([, t]) => allowed(ctx, t)).map(([name]) => name);
}

export function allowed(ctx, t) {
  const who = ctx.kind === 'admin' ? 'admin' : ctx.kind === 'staff' ? 'staff' : ctx.role;
  if (!t.who.includes(who)) return false;
  if (ctx.kind === 'admin') return true;
  if (t.ownerOnly && who !== 'owner') return false;
  if (t.cap && !ctx.ent.ai.caps[t.cap]) return false;
  if (t.feature && !ctx.ent.features[t.feature]) return false;
  if (ctx.kind === 'staff') {
    if (t.perm && !ctx.perms[t.perm]) return false;
    if (t.write && !ctx.perms.aiActions) return false;
  }
  return true;
}

export const toolSchema = (name) => ({ type: 'function', function: { name, description: TOOLS[name].desc, parameters: TOOLS[name].params } });
