// Pure loyalty rules. No database access here, so every rule is unit-testable.

export const DEFAULT_TIERS = [
  { key: 'regular', name: 'عادي', minPoints: 0, multiplier: 1, stampsRequired: null },
  { key: 'premium', name: 'بريميوم', minPoints: 500, multiplier: 1.5, stampsRequired: 8 },
  { key: 'vip', name: 'VIP', minPoints: 2000, multiplier: 2, stampsRequired: 6 }
];

export const round3 = (n) => Math.round(n * 1000) / 1000;

export function sortedTiers(tiers) {
  const list = Array.isArray(tiers) && tiers.length ? tiers : DEFAULT_TIERS;
  return [...list].sort((a, b) => a.minPoints - b.minPoints);
}

export function tierFor(tiers, lifetimePoints) {
  const list = sortedTiers(tiers);
  let t = list[0];
  for (const x of list) if (lifetimePoints >= x.minPoints) t = x;
  return t;
}

export function nextTier(tiers, lifetimePoints) {
  const list = sortedTiers(tiers);
  const n = list.find((x) => x.minPoints > lifetimePoints);
  return n ? { tier: n, remaining: n.minPoints - lifetimePoints } : null;
}

export function stampsRequired(program, tierKey) {
  const t = sortedTiers(program.tiers).find((x) => x.key === tierKey);
  return (t && t.stampsRequired) || program.stamps_required;
}

/** Local time in Oman (UTC+4, no DST) for campaign windows. */
export function omanClock(now = new Date()) {
  const local = new Date(now.getTime() + 4 * 3600 * 1000);
  return { weekday: local.getUTCDay(), hour: local.getUTCHours() };
}

export function audienceMatches(audience, customer, now = new Date()) {
  const DAY = 86400000;
  switch (audience) {
    case 'premium': return customer.tier !== 'regular';
    case 'at_risk': return Boolean(customer.last_visit_at) && now - new Date(customer.last_visit_at) >= 30 * DAY;
    case 'new': return now - new Date(customer.joined_at) <= 30 * DAY;
    default: return true;
  }
}

export function campaignLive(c, now = new Date()) {
  if (c.status !== 'active') return false;
  if (c.starts_at && new Date(c.starts_at) > now) return false;
  if (c.ends_at && new Date(c.ends_at) <= now) return false;
  const { weekday, hour } = omanClock(now);
  if (c.weekdays && c.weekdays.length && !c.weekdays.includes(weekday)) return false;
  if (c.start_hour != null && c.end_hour != null && !(hour >= c.start_hour && hour < c.end_hour)) return false;
  return c.kind !== 'message';
}

/** Choose the single best live campaign for this customer right now. */
export function bestCampaign(campaigns, customer, now = new Date()) {
  const live = campaigns.filter((c) => campaignLive(c, now) && audienceMatches(c.audience, customer, now));
  live.sort((a, b) => (b.multiplier + b.bonus_stamps) - (a.multiplier + a.bonus_stamps));
  return live[0] || null;
}

/**
 * A visit: one stamp (plus any campaign bonus), points on the bill, cashback.
 * Stamps roll over into rewards when the card fills.
 */
export function computeVisit({ program, customer, amountOmr = 0, campaign = null }) {
  const amount = Math.max(0, Number(amountOmr) || 0);
  const tier = tierFor(program.tiers, customer.lifetime_points);
  const campMult = campaign && campaign.kind === 'multiplier' ? Number(campaign.multiplier) || 1 : 1;
  const bonus = campaign && campaign.kind === 'bonus_stamp' ? Number(campaign.bonus_stamps) || 0 : 0;
  const points = Math.floor(amount * program.points_per_omr * tier.multiplier * campMult);
  const required = stampsRequired(program, tier.key);
  let stamps = customer.stamps + 1 + bonus;
  let rewards = 0;
  while (stamps >= required) { stamps -= required; rewards += 1; }
  const cashback = round3(amount * (Number(program.cashback_pct) || 0) / 100);
  const lifetime = customer.lifetime_points + points;
  const newTier = tierFor(program.tiers, lifetime);
  return {
    pointsDelta: points,
    stampsDelta: stamps - customer.stamps,
    rewardsDelta: rewards,
    cashbackDelta: cashback,
    stampsAfter: stamps,
    lifetimeAfter: lifetime,
    tierBefore: tier.key,
    tierAfter: newTier.key,
    tierChanged: newTier.key !== tier.key,
    multiplier: tier.multiplier * campMult,
    bonusStamps: bonus,
    campaignId: campaign ? campaign.id : null
  };
}

/** Points can be spent in whole blocks (e.g. 100 points = 0.500 OMR), fully or partly. */
export function pointsValue(program, points) {
  const blocks = Math.floor(points / program.redeem_points);
  return round3(blocks * Number(program.redeem_value));
}

export function computePointsRedeem({ program, customer, omr }) {
  const value = Number(program.redeem_value);
  const want = Math.max(0, Number(omr) || 0);
  const maxBlocks = Math.floor(customer.points / program.redeem_points);
  const blocks = Math.min(maxBlocks, Math.floor(round3(want / value) + 1e-9));
  if (blocks < 1) return { ok: false, error: maxBlocks < 1 ? 'not_enough_points' : 'amount_too_small', maxOmr: round3(maxBlocks * value) };
  return { ok: true, pointsDelta: -blocks * program.redeem_points, discountOmr: round3(blocks * value), maxOmr: round3(maxBlocks * value) };
}

export function computeCashbackRedeem({ customer, omr }) {
  const want = round3(Math.max(0, Number(omr) || 0));
  const bal = Number(customer.cashback);
  if (want <= 0) return { ok: false, error: 'amount_too_small' };
  if (want > bal + 1e-9) return { ok: false, error: 'not_enough_cashback', maxOmr: bal };
  return { ok: true, cashbackDelta: -want, discountOmr: want };
}

/** Which picture of the card's 0–10 story to show for the current progress. */
export function stripIndex(stamps, required, rewards) {
  if (rewards > 0) return 10;
  return Math.max(0, Math.min(9, Math.round((stamps / required) * 10)));
}

/** Add bonus stamps (referral, birthday) with the same roll-over as a visit. */
export function addStamps(program, tierKey, stamps, n) {
  const required = stampsRequired(program, tierKey);
  let s = stamps + Math.max(0, n), rewards = 0;
  while (s >= required) { s -= required; rewards += 1; }
  return { stamps: s, rewards };
}

/** True when today (Muscat time) is within `days` of the customer's birthday and this year's gift isn't given yet. */
export function birthdayDue(birthday, givenYear, now = new Date(), days = 7) {
  if (!birthday) return false;
  const d = birthday instanceof Date ? birthday : new Date(String(birthday).slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return false;
  const local = new Date(now.getTime() + 4 * 3600 * 1000);
  const year = local.getUTCFullYear();
  if (givenYear === year) return false;
  const today = Date.UTC(year, local.getUTCMonth(), local.getUTCDate());
  for (const y of [year - 1, year, year + 1]) {
    const b = Date.UTC(y, d.getUTCMonth(), d.getUTCDate());
    if (Math.abs(today - b) <= days * 86400000) return true;
  }
  return false;
}
