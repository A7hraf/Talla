import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TIERS, addStamps, birthdayDue } from '../lib/loyalty.js';

const program = { tiers: DEFAULT_TIERS, stamps_required: 10 };

test('bonus stamps roll over into a reward', () => {
  assert.deepEqual(addStamps(program, 'regular', 9, 2), { stamps: 1, rewards: 1 });
  assert.deepEqual(addStamps(program, 'premium', 6, 1), { stamps: 7, rewards: 0 });
  assert.deepEqual(addStamps(program, 'vip', 5, 1), { stamps: 0, rewards: 1 });
});

test('birthday gift is due within a week, once a year, across new year', () => {
  const now = new Date('2026-11-28T10:00:00Z');
  assert.equal(birthdayDue('1990-12-02', null, now), true);
  assert.equal(birthdayDue('1990-12-02', 2026, now), false);
  assert.equal(birthdayDue('1990-12-20', null, now), false);
  assert.equal(birthdayDue(null, null, now), false);
  assert.equal(birthdayDue('1995-01-02', null, new Date('2026-12-30T08:00:00Z')), true);
});

test('a member who never visited is not "at risk"', async () => {
  const { audienceMatches } = await import('../lib/loyalty.js');
  assert.equal(audienceMatches('at_risk', { last_visit_at: null }), false);
  assert.equal(audienceMatches('at_risk', { last_visit_at: new Date(Date.now() - 40 * 86400000) }), true);
});
