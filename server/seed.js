// Demo data: "مقهى الواحة" with 3 branches, staff, ~220 members and 2 months of visits.
// Runs only when the database has no merchants. In production it also requires SEED_DEMO=true.
import bcrypt from 'bcryptjs';
import './env.js';
import { pool, one, q, id } from './db.js';
import { hashPassword } from './auth.js';
import { DEFAULT_TIERS } from './lib/loyalty.js';
import { TEMPLATES } from '../shared/design.js';
import { presetLayout } from '../shared/canvas.js';
import { createCustomer, recordVisit, redeemReward, redeemPoints, recomputeTiers } from './lib/cards.js';

const ifEmpty = process.argv.includes('--if-empty');

let seed = 42;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rnd() * a.length)];

const FIRST = ['أحمد', 'محمد', 'سالم', 'خالد', 'سعيد', 'يوسف', 'علي', 'حمد', 'ناصر', 'سيف', 'فهد', 'عبدالله', 'فاطمة', 'مريم', 'عائشة', 'نورة', 'ريم', 'هدى', 'شيخة', 'زينب', 'أمل', 'منى', 'بدرية', 'جميلة'];
const LAST = ['البلوشي', 'الهنائي', 'الريامي', 'الكندي', 'الحارثي', 'السيابي', 'المعمري', 'الشحي', 'الفارسي', 'الغافري', 'البوسعيدي', 'الكلباني', 'العامري', 'الرواحي', 'الجابري', 'المقبالي'];

async function main() {
  const existing = await one('SELECT count(*)::int AS n FROM merchants');
  if (ifEmpty && process.env.NODE_ENV === 'production' && process.env.SEED_DEMO !== 'true') { console.log('seed: SEED_DEMO is not true, skipping'); return; }
  if (ifEmpty && existing.n > 0) { await seedGrowth(); console.log('seed: database not empty, skipping'); return; }

  const mid = id();
  await q("INSERT INTO merchants (id, name, slug, business_type, logo_letter, logo_color, phone) VALUES ($1,'مقهى الواحة','alwaha','cafe','و','#FF6B5B','+96891234567')", [mid]);
  await q("INSERT INTO programs (merchant_id, theme, color, reward_text, cashback_pct, welcome_stamps, tiers) VALUES ($1,'house','teal','قهوة مجانية',1,1,$2)", [mid, JSON.stringify(DEFAULT_TIERS)]);
  const pw = process.env.DEMO_PASSWORD || 'talla-demo-2026';
  await q("INSERT INTO users (id, merchant_id, name, email, password_hash, role) VALUES ($1,$2,'سالم الهنائي','demo@talla.om',$3,'owner')", [id(), mid, await hashPassword(pw)]);

  const branches = [];
  for (const [name, addr, lat, lng, w] of [['القرم', 'شارع القرم التجاري، مسقط', 23.6142, 58.4753, 0.5], ['الخوير', 'الخوير 33، مسقط', 23.5880, 58.4059, 0.32], ['صحار', 'طريق صحار البحري', 24.3473, 56.7093, 0.18]]) {
    const b = await one('INSERT INTO branches (id, merchant_id, name, address, lat, lng, notify_radius, notify_text) VALUES ($1,$2,$3,$4,$5,$6,150,$7) RETURNING *',
      [id(), mid, name, addr, lat, lng, 'أنت قريب من مقهى الواحة. طلّة؟']);
    branches.push({ ...b, w });
  }
  // demo logins: username + the demo password (real shops get a temporary password they must change)
  const staffDefs = [['سالم الهنائي', 'cashier', 0, 'salem.alwaha'], ['مريم الشحية', 'cashier', 1, 'maryam.alwaha'], ['يوسف الفارسي', 'cashier', 2, 'yousef.alwaha'], ['عبدالله الكلباني', 'manager', 0, 'abdullah.alwaha']];
  const staff = [];
  const demoHash = await bcrypt.hash('cashier-demo-26', 10);
  for (const [name, role, bi, username] of staffDefs) {
    staff.push(await one('INSERT INTO staff (id, merchant_id, branch_id, name, role, username, password_hash, last_seen_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now()) RETURNING *',
      [id(), mid, branches[bi].id, name, role, username, demoHash]));
  }
  const now = Date.now(), DAY = 86400000;
  await q(`INSERT INTO campaigns (id, merchant_id, name, kind, multiplier, audience, weekdays, start_hour, end_hour, starts_at, message, send_wallet)
    VALUES ($1,$2,'ثلاثاء الهدوء','multiplier',2,'all','{2}',14,17,$3,'نقاطك مضاعفة كل ثلاثاء من 2 إلى 5 مساءً في {المحل}.',true)`, [id(), mid, new Date(now - 60 * DAY)]);
  await q(`INSERT INTO campaigns (id, merchant_id, name, kind, bonus_stamps, audience, starts_at, message, send_whatsapp)
    VALUES ($1,$2,'اشتقنا لك','bonus_stamp',1,'at_risk',$3,'هلا {الاسم}! اشتقنا لك في {المحل}. زيارتك القادمة عليها ختم إضافي.',true)`, [id(), mid, new Date(now - 40 * DAY)]);

  const phones = new Set();
  const N = 220;
  for (let i = 0; i < N; i++) {
    let phone;
    do phone = '+968' + pick(['9', '7']) + String(Math.floor(rnd() * 9000000 + 1000000)); while (phones.has(phone));
    phones.add(phone);
    const name = pick(FIRST) + ' ' + pick(LAST);
    const joinedDaysAgo = Math.floor(rnd() * 70) + 1;
    const joined = new Date(now - joinedDaysAgo * DAY - Math.floor(rnd() * 8) * 3600000);
    const bday = rnd() < 0.4 ? new Date(1980 + Math.floor(rnd() * 25), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 27)).toISOString().slice(0, 10) : null;
    const c = await createCustomer(mid, { name, phone, birthday: bday, source: rnd() < 0.62 ? 'whatsapp' : 'link' });
    await q('UPDATE customers SET joined_at=$1 WHERE id=$2', [joined, c.id]);
    await q("UPDATE transactions SET created_at=$1 WHERE customer_id=$2 AND type='join'", [joined, c.id]);
    const loyal = rnd();
    const visits = loyal < 0.15 ? 0 : loyal < 0.55 ? 1 + Math.floor(rnd() * 4) : loyal < 0.9 ? 4 + Math.floor(rnd() * 8) : 12 + Math.floor(rnd() * 14);
    const home = rnd() < branches[0].w ? 0 : rnd() < 0.64 ? 1 : 2;
    const goneQuiet = rnd() < 0.18;
    let t = joined.getTime();
    for (let v = 0; v < visits; v++) {
      t += (joinedDaysAgo * DAY) / (visits + 1) * (0.5 + rnd());
      if (goneQuiet && t > now - 33 * DAY) break;
      if (t > now - 30 * 60000) break;
      const d = new Date(t);
      const hourPick = rnd();
      const hour = hourPick < 0.3 ? 7 + Math.floor(rnd() * 3) : hourPick < 0.5 ? 12 + Math.floor(rnd() * 2) : hourPick < 0.6 ? 14 + Math.floor(rnd() * 3) : 18 + Math.floor(rnd() * 4);
      d.setUTCHours(hour - 4, Math.floor(rnd() * 60));
      if (d.getTime() > now) continue;
      const bi = rnd() < 0.85 ? home : Math.floor(rnd() * 3);
      const st = staff.find((s) => s.branch_id === branches[bi].id) || staff[0];
      const amount = rnd() < 0.88 ? Math.round((1.2 + rnd() * 5.3) * 20) / 20 : 0;
      const out = await recordVisit(mid, { customerId: c.id, amountOmr: amount, branchId: branches[bi].id, staffId: st.id, now: d });
      if (out.card.rewards > 0 && rnd() < 0.8) {
        await redeemReward(mid, { customerId: c.id, branchId: branches[bi].id, staffId: st.id });
        await q("UPDATE transactions SET created_at=$1 WHERE customer_id=$2 AND type='reward_redeem' AND created_at > now() - interval '1 minute'", [new Date(d.getTime() + 60000), c.id]);
      } else if (out.card.points >= 300 && rnd() < 0.15) {
        await redeemPoints(mid, { customerId: c.id, omr: 1, branchId: branches[bi].id, staffId: st.id });
        await q("UPDATE transactions SET created_at=$1 WHERE customer_id=$2 AND type='points_redeem' AND created_at > now() - interval '1 minute'", [new Date(d.getTime() + 60000), c.id]);
      }
    }
  }
  // A suspicious burst for the fraud alert demo: 5 manual stamps from Yousef in Sohar within the hour.
  const sohar = branches[2], yousef = staff[2];
  const victims = await q('SELECT id FROM customers WHERE merchant_id=$1 ORDER BY random() LIMIT 5', [mid]);
  for (let k = 0; k < victims.length; k++) {
    await recordVisit(mid, { customerId: victims[k].id, amountOmr: 0, branchId: sohar.id, staffId: yousef.id, now: new Date(now - (50 - k * 9) * 60000) });
  }
  await q("UPDATE transactions SET flagged = true WHERE staff_id = $1 AND created_at > now() - interval '60 minutes' AND amount_omr IS NULL", [yousef.id]);
  const n = await one('SELECT count(*)::int AS c FROM transactions WHERE merchant_id=$1', [mid]);
  await seedGrowth();
  console.log(`seed: created demo merchant (alwaha) with ${N} members and ${n.c} transactions. Login demo@talla.om`);
}

const GOOD = ['القهوة ممتازة والخدمة سريعة', 'أفضل كرك في مسقط', 'الموظفين محترمين جداً', 'المكان نظيف ومريح', 'أحب بطاقة الطلّات، فكرة حلوة', 'سالم دائماً مبتسم'];
const MID = ['الانتظار كان طويل شوي', 'جيد بس الأسعار ارتفعت'];
const BAD = ['الطلب وصل بارد وتأخر كثير', 'ما سجّلوا لي الختم، اضطريت أطلب مرتين'];

/** A showcase card design and shop info for the demo shop (only if it has none yet). */
async function seedDesign() {
  const m = await one("SELECT m.id, m.info, p.design FROM merchants m JOIN programs p ON p.merchant_id = m.id WHERE m.slug = 'alwaha'");
  if (!m || (m.design && Object.keys(m.design).length)) return;
  const design = {
    base: { layout: 'story', theme: 'cups', bg: '#0A4F4E', fg: '#FFFFFF', label: '#9FD6CF', stampBg: '#0E7C7B', stampBg2: '#0A4F4E', slot: '#FFFFFF', pattern: 'dots', stampIcon: 'cup' },
    tiers: {
      premium: { custom: true, layout: 'stamps', stampIcon: 'cup', pattern: 'waves', bg: '#3E4A56', fg: '#FFFFFF', label: '#C9D3DD', stampBg: '#6B7987', stampBg2: '#3E4A56', slot: '#FFFFFF' },
      vip: { custom: true, layout: 'stamps', stampIcon: 'star', pattern: 'sparkle', bg: '#17130C', fg: '#F7E7C1', label: '#C9A55A', stampBg: '#2A2216', stampBg2: '#0E0B07', slot: '#E8C77A' }
    },
    front: ['tier', 'points'], showName: true, logoText: ''
  };
  await q('UPDATE programs SET design = $1 WHERE merchant_id = $2', [JSON.stringify(design), m.id]);
  if (!m.info || !Object.keys(m.info).length) {
    await q('UPDATE merchants SET info = $1 WHERE id = $2', [JSON.stringify({ about: 'قهوة مختصة وكرك على الأصول، محمّصة في مسقط.', hours: 'السبت–الخميس 7ص–11م\nالجمعة 4م–12ص', phone: '+968 9123 4567', instagram: '@alwaha.cafe', terms: 'المكافأة لا تُستبدل نقداً، وصالحة في جميع الفروع.' }), m.id]);
  }
}

/** Rewards menu, a visit challenge, coupons and tags for the demo shop (once). */
async function seedFeatures(mid) {
  const has = await one('SELECT count(*)::int AS n FROM rewards WHERE merchant_id = $1', [mid]);
  if (has.n > 0) return;
  for (const [name, points, icon, description] of [['كرك مجاني', 60, 'cup', null], ['كيكة اليوم', 150, 'cake', 'قطعة من كيكة اليوم'], ['عصير طازج', 220, 'juice', null], ['كيس قهوة 250غ', 400, 'gift', 'من محمصتنا']]) {
    await q('INSERT INTO rewards (id, merchant_id, name, points, icon, description) VALUES ($1,$2,$3,$4,$5,$6)', [id(), mid, name, points, icon, description]);
  }
  await q(`UPDATE programs SET challenge = $2, stamp_cooldown_min = 10 WHERE merchant_id = $1`, [mid, JSON.stringify({ active: true, visits: 3, days: 14, bonus: 1 })]);
  const churn = await q(`SELECT id FROM customers c WHERE c.merchant_id = $1 AND c.visits >= 3 AND c.last_visit_at < now() - greatest(interval '14 days', 2 * ((c.last_visit_at - c.joined_at) / greatest(c.visits - 1, 1)))`, [mid]);
  const batch = id();
  for (const c of churn) await q(`INSERT INTO coupons (id, merchant_id, customer_id, title, kind, value, batch, source, expires_at) VALUES ($1,$2,$3,'خصم 20% لعودتك','percent',20,$4,'segment:churn', now() + interval '14 days')`, [id(), mid, c.id, batch]);
  const tagged = await q('SELECT id FROM customers WHERE merchant_id = $1 ORDER BY visits DESC LIMIT 30', [mid]);
  for (const [i, c] of tagged.entries()) await q('UPDATE customers SET tags = $2 WHERE id = $1', [c.id, i % 3 === 0 ? ['يحب الكرك', 'موظف شركة'] : i % 3 === 1 ? ['يحب الكرك'] : ['عائلة']]);
  await q("UPDATE customers SET notes = 'يفضّل الكرك بدون سكر' WHERE id = $1", [tagged[0] && tagged[0].id]);
}

/** Ratings, referrals and birthdays for the demo shop; added once, also to an existing demo database. */
/** Levels with perks, card fields, monthly goals and reward cost for the demo shop (once, marked by goals). */
async function seedLevelsAndGoals(mid) {
  const m = await one('SELECT goals FROM merchants WHERE id = $1', [mid]);
  if (!m || (m.goals && Object.keys(m.goals).length)) return;
  const tiers = [
    { key: 'regular', name: 'عادي', minPoints: 0, multiplier: 1, stampsRequired: null, perk: '' },
    { key: 'premium', name: 'فضي', minPoints: 200, multiplier: 1.25, stampsRequired: 9, perk: 'حجم أكبر بنفس السعر' },
    { key: 'gold', name: 'ذهبي', minPoints: 400, multiplier: 1.5, stampsRequired: 8, cashbackPct: 3, perk: 'أولوية في الطلب' },
    { key: 'vip', name: 'VIP', minPoints: 700, multiplier: 2, stampsRequired: 6, cashbackPct: 5, perk: 'قهوة مجانية في عيد ميلادك + دعوات للتذوق' }
  ];
  const p = await one('SELECT design FROM programs WHERE merchant_id = $1', [mid]);
  const design = p.design || {};
  if (!design.fields) {
    design.fields = { header: 'stamps', front: ['name', 'level', 'points', 'c_wifi'], back: ['nextLevel', 'perk', 'c_wifi', 'about', 'hours', 'phone', 'instagram', 'branches', 'terms', 'link'],
      custom: [{ id: 'c_wifi', label: 'واي فاي', value: 'Alwaha-Guest' }] };
  }
  if (design.tiers && !design.tiers.gold) design.tiers.gold = { custom: true, layout: 'stamps', stampIcon: 'crown', stampStyle: 'coin', slotShape: 'hexagon', pattern: 'islamic', bg: '#3A2A10', fg: '#FFF4DA', label: '#E8C77A', stampBg: '#5A4320', stampBg2: '#2A1E0A', slot: '#F3DDA0' };
  await q('UPDATE programs SET tiers = $1, tier_metric = $2, reward_cost_omr = 0.45, design = $3 WHERE merchant_id = $4', [JSON.stringify(tiers), 'points', JSON.stringify(design), mid]);
  await recomputeTiers(mid);
  const last = await one(`SELECT count(*) FILTER (WHERE type IN ('visit','purchase'))::int AS visits, coalesce(sum(amount_omr), 0)::float AS sales FROM transactions WHERE merchant_id = $1 AND created_at > now() - interval '30 days'`, [mid]);
  const joined = await one(`SELECT count(*)::int AS n FROM customers WHERE merchant_id = $1 AND joined_at > now() - interval '30 days'`, [mid]);
  const up = (v, step) => Math.max(step, Math.ceil((v * 1.15) / step) * step);
  await q('UPDATE merchants SET goals = $1 WHERE id = $2', [JSON.stringify({ members: up(joined.n, 10), visits: up(last.visits, 50), sales: up(last.sales, 100) }), mid]);
}

/** A premium look per level and the centred luxury layout for the demo shop (once: only while it has no free layout). */
async function seedPremiumLook(mid) {
  const p = await one('SELECT design FROM programs WHERE merchant_id = $1', [mid]);
  const design = p && p.design ? p.design : {};
  if (design.canvas && Array.isArray(design.canvas.front) && design.canvas.front.length) return;
  const tpl = (id) => ({ ...(TEMPLATES.find((t) => t.id === id) || TEMPLATES[0]).style });
  design.base = { ...(design.base || {}), ...tpl('banknote'), stampIcon: 'cup' };
  design.tiers = { ...(design.tiers || {}),
    premium: { custom: true, ...tpl('platinum'), stampIcon: 'cup' },
    gold: { custom: true, ...tpl('royal-black'), stampIcon: 'cup' },
    vip: { custom: true, ...tpl('onyx'), stampIcon: 'crown' } };
  const L = presetLayout('luxury', design.fields || {});
  design.canvas = { on: true, shape: 'pass', front: L.front, back: L.back };
  await q('UPDATE programs SET design = $1 WHERE merchant_id = $2', [JSON.stringify(design), mid]);
}

async function seedGrowth() {
  const m = await one("SELECT id FROM merchants WHERE slug = 'alwaha'");
  if (!m) return;
  await seedDesign();
  await seedFeatures(m.id);
  await seedLevelsAndGoals(m.id);
  await seedPremiumLook(m.id);
  const has = await one('SELECT count(*)::int AS n FROM feedback WHERE merchant_id = $1', [m.id]);
  if (has.n > 0) return;
  const visits = await q(`SELECT DISTINCT ON (customer_id) id, customer_id, branch_id, staff_id, created_at FROM transactions
    WHERE merchant_id = $1 AND type IN ('visit','purchase') AND created_at > now() - interval '30 days' AND NOT flagged ORDER BY customer_id, created_at DESC`, [m.id]);
  let k = 0;
  for (const v of visits) {
    if (rnd() > 0.45) continue;
    const x = rnd();
    const rating = x < 0.62 ? 5 : x < 0.85 ? 4 : x < 0.94 ? 3 : x < 0.97 ? 2 : 1;
    const comment = rnd() < 0.4 ? (rating >= 4 ? pick(GOOD) : rating === 3 ? pick(MID) : pick(BAD)) : null;
    await q('INSERT INTO feedback (id, merchant_id, customer_id, transaction_id, branch_id, staff_id, rating, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [id(), m.id, v.customer_id, v.id, v.branch_id, v.staff_id, rating, comment, new Date(new Date(v.created_at).getTime() + 3600000)]);
    k++;
  }
  // One recent unhappy guest so the alert shows on the dashboard.
  const last = visits.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
  if (last) await q("UPDATE feedback SET rating = 2, comment = $2, created_at = now() - interval '5 hours' WHERE transaction_id = $1", [last.id, BAD[0]]);
  // Referrals: some recent members were invited by regulars.
  const recent = await q("SELECT id FROM customers WHERE merchant_id = $1 AND joined_at > now() - interval '30 days' ORDER BY joined_at", [m.id]);
  const regulars = await q('SELECT id FROM customers WHERE merchant_id = $1 ORDER BY visits DESC LIMIT 15', [m.id]);
  for (let i = 0; i < recent.length; i++) {
    if (rnd() > 0.4) continue;
    await q('UPDATE customers SET referred_by = $1, referral_paid = visits > 0, source = $3 WHERE id = $2', [pick(regulars).id, recent[i].id, 'referral']);
  }
  await q(`UPDATE customers SET birthday = (date '1990-01-01' + ((random() * 12000)::int)) WHERE merchant_id = $1 AND birthday IS NULL AND random() < 0.5`, [m.id]);
  console.log('seed: added ' + k + ' ratings, referrals and birthdays to the demo shop');
}

main().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
