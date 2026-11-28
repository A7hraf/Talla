import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TIERS, computeVisit, computePointsRedeem, computeCashbackRedeem, tierFor, nextTier, campaignLive, stripIndex, pointsValue } from '../lib/loyalty.js';

const program = { tiers: DEFAULT_TIERS, stamps_required: 10, points_per_omr: 10, redeem_points: 100, redeem_value: 0.5, cashback_pct: 2 };
const cust = (o = {}) => ({ tier: 'regular', points: 0, lifetime_points: 0, stamps: 0, rewards: 0, cashback: 0, joined_at: new Date(), last_visit_at: null, ...o });

test('1 OMR = 10 points for a regular member', () => {
  const r = computeVisit({ program, customer: cust(), amountOmr: 3.25 });
  assert.equal(r.pointsDelta, 32);
  assert.equal(r.stampsDelta, 1);
  assert.equal(r.cashbackDelta, 0.065);
});

test('premium earns 1.5x and needs 8 stamps', () => {
  const r = computeVisit({ program, customer: cust({ lifetime_points: 600, stamps: 7 }), amountOmr: 2 });
  assert.equal(r.pointsDelta, 30);
  assert.equal(r.rewardsDelta, 1);
  assert.equal(r.stampsAfter, 0);
});

test('the 10th stamp turns into a reward', () => {
  const r = computeVisit({ program, customer: cust({ stamps: 9 }) });
  assert.equal(r.rewardsDelta, 1);
  assert.equal(r.stampsAfter, 0);
});

test('double-points campaign multiplies on top of tier', () => {
  const r = computeVisit({ program, customer: cust({ lifetime_points: 2500 }), amountOmr: 1, campaign: { id: 'c', kind: 'multiplier', multiplier: 2, bonus_stamps: 0 } });
  assert.equal(r.pointsDelta, 40);
});

test('tier upgrade is detected on the same card', () => {
  const r = computeVisit({ program, customer: cust({ lifetime_points: 490 }), amountOmr: 2 });
  assert.equal(r.tierChanged, true);
  assert.equal(r.tierAfter, 'premium');
});

test('points redeem in whole blocks, partly or fully', () => {
  const c = cust({ points: 350 });
  assert.deepEqual(computePointsRedeem({ program, customer: c, omr: 1 }), { ok: true, pointsDelta: -200, discountOmr: 1, maxOmr: 1.5 });
  assert.equal(computePointsRedeem({ program, customer: c, omr: 5 }).discountOmr, 1.5);
  assert.equal(computePointsRedeem({ program, customer: cust({ points: 50 }), omr: 1 }).error, 'not_enough_points');
  assert.equal(pointsValue(program, 350), 1.5);
});

test('cashback cannot exceed balance', () => {
  assert.equal(computeCashbackRedeem({ customer: cust({ cashback: 0.4 }), omr: 0.5 }).error, 'not_enough_cashback');
  assert.equal(computeCashbackRedeem({ customer: cust({ cashback: 0.4 }), omr: 0.4 }).discountOmr, 0.4);
});

test('tiers and next tier', () => {
  assert.equal(tierFor(DEFAULT_TIERS, 2100).key, 'vip');
  assert.deepEqual(nextTier(DEFAULT_TIERS, 450).remaining, 50);
  assert.equal(nextTier(DEFAULT_TIERS, 2100), null);
});

test('campaign window uses Oman time', () => {
  const c = { status: 'active', kind: 'multiplier', weekdays: [2], start_hour: 14, end_hour: 17, starts_at: null, ends_at: null };
  assert.equal(campaignLive(c, new Date('2026-12-01T11:00:00Z')), true);  // Tue 15:00 Muscat
  assert.equal(campaignLive(c, new Date('2026-12-01T14:00:00Z')), false); // Tue 18:00 Muscat
});

test('card picture follows progress', () => {
  assert.equal(stripIndex(7, 10, 0), 7);
  assert.equal(stripIndex(4, 8, 0), 5);
  assert.equal(stripIndex(0, 10, 1), 10);
});
