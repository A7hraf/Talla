import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLANS, entitlements, cleanPlan, staffPerms, STAFF_PERM_KEYS, FEATURE_KEYS } from '../../shared/plans.js';
import { TOOLS, toolsFor, validateArgs } from '../lib/ai/tools.js';
import { cleanElement } from '../../shared/canvas.js';

const ent = (plan = 'business', overrides) => entitlements(plan, DEFAULT_PLANS, overrides);
const owner = (e = ent()) => ({ kind: 'user', role: 'owner', ent: e });
const manager = (e = ent()) => ({ kind: 'user', role: 'manager', ent: e });
const cashier = (custom, e = ent()) => ({ kind: 'staff', role: 'cashier', ent: e, perms: staffPerms('cashier', custom) });
const admin = { kind: 'admin' };

test('plans: the basic plan has no assistant, the business plan has no limits on customers', () => {
  assert.equal(ent('basic').ai.enabled, false);
  assert.equal(ent('business').limits.customers, null);
  assert.equal(ent('pro').features.api, false);
  assert.equal(ent('nope').plan, 'pro');
});

test('plans: per-shop overrides win over the plan, junk is ignored', () => {
  const e = ent('basic', { features: { coupons: true, hacked: true }, limits: { staff: 7 }, ai: { enabled: true, monthlyMessages: 5 } });
  assert.equal(e.features.coupons, true);
  assert.equal(e.features.hacked, undefined);
  assert.equal(e.limits.staff, 7);
  assert.equal(e.ai.monthlyMessages, 5);
  const off = ent('business', { features: { ai: false } });
  assert.equal(off.ai.enabled, false, 'turning the ai feature off turns the assistant off');
});

test('plans: cleanPlan keeps every key and coerces types', () => {
  const p = cleanPlan({ name: '  X  ', features: { coupons: 'yes' }, limits: { staff: -3 } }, DEFAULT_PLANS.pro);
  assert.equal(p.name, 'X');
  assert.deepEqual(Object.keys(p.features).sort(), [...FEATURE_KEYS].sort());
  assert.equal(typeof p.features.coupons, 'boolean');
  assert.ok(p.limits.staff === null || p.limits.staff >= 0);
});

test('staff permissions: role defaults, owner choices on top, unknown keys dropped', () => {
  const base = staffPerms('cashier');
  assert.deepEqual(Object.keys(base).sort(), [...STAFF_PERM_KEYS].sort());
  const custom = staffPerms('cashier', { phone: !base.phone, root: true });
  assert.equal(custom.phone, !base.phone);
  assert.equal(custom.root, undefined);
});

test('assistant tools: no tool lets the model pick a shop', () => {
  for (const [name, t] of Object.entries(TOOLS)) {
    const props = Object.keys((t.params && t.params.properties) || {});
    assert.ok(!props.some((k) => /merchant|shop_?id|tenant/i.test(k)), name + ' must not take a shop id');
  }
  // an extra merchant id is dropped before any tool runs
  assert.deepEqual(validateArgs(TOOLS.customer_details.params, { ref: 'A1', merchantId: 'other' }), { ref: 'A1' });
});

test('assistant tools: arguments are checked', () => {
  assert.throws(() => validateArgs(TOOLS.record_visit.params, {}), /missing/);
  assert.throws(() => validateArgs(TOOLS.record_visit.params, { ref: 'x', amountOmr: -1 }), /small/);
  assert.throws(() => validateArgs(TOOLS.record_visit.params, { ref: 'x', amountOmr: 'abc' }), /bad/);
});

test('assistant tools: each person only gets what they may do', () => {
  const o = toolsFor(owner()), m = toolsFor(manager()), c = toolsFor(cashier()), a = toolsFor(admin);
  assert.ok(o.includes('create_coupon') && o.includes('shop_overview'));
  assert.ok(m.includes('shop_overview') && !m.includes('create_coupon'), 'owner-only actions');
  assert.ok(!c.includes('shop_overview') && !c.includes('program_report') && !c.includes('create_coupon'), 'cashier sees no shop-wide numbers');
  assert.ok(!c.some((n) => TOOLS[n].who.includes('admin') && !TOOLS[n].who.includes('staff')));
  assert.ok(a.includes('platform_overview') && !o.includes('platform_overview') && !c.includes('list_shops'));
  // the owner switches a cashier's history permission off: the assistant loses customer lookup too
  assert.ok(!toolsFor(cashier({ history: false })).includes('find_customers'));
  // registering customers and paying out rewards follow the same cashier permissions
  assert.ok(!toolsFor(cashier({ register: false, aiActions: true })).includes('add_customer'));
  assert.ok(!toolsFor(cashier({ redeemReward: false, aiActions: true })).includes('redeem_reward'));
  assert.ok(toolsFor(cashier({ redeemReward: true, aiActions: true })).includes('redeem_reward'));
  // assistant actions need their own permission
  assert.ok(!toolsFor(cashier({ aiActions: false })).includes('record_visit'));
  // the admin turns a capability or feature off for the shop: the tools go away
  assert.ok(!toolsFor(owner(ent('business', { ai: { caps: { actions: false } } }))).some((n) => TOOLS[n].write));
  assert.ok(!toolsFor(owner(ent('business', { features: { coupons: false } }))).includes('create_coupon'));
});

test('card layout: rotation and lock survive cleaning, rotation is clamped', () => {
  const e = cleanElement({ id: 'eabc1', type: 'text', x: 10, y: 10, w: 30, h: 8, rot: 400, locked: true, text: 'hi' });
  assert.equal(e.rot, 180);
  assert.equal(e.locked, true);
  assert.equal(cleanElement({ id: 'eabc2', type: 'text', x: 1, y: 1, w: 3, h: 3, locked: 'yes' }).locked, false);
});

test('accounts: usernames, passwords and temporary passwords', async () => {
  const { zUsername, zPassword, tempPassword } = await import('../lib/accounts.js');
  assert.equal(zUsername.parse(' Salem.Alwaha '), 'salem.alwaha');
  assert.throws(() => zUsername.parse('سالم'));
  assert.throws(() => zUsername.parse('ab'));
  assert.throws(() => zPassword.parse('12345678'), /حروف وأرقام/);
  assert.throws(() => zPassword.parse('abc12'));
  assert.equal(zPassword.parse('kahwa2026'), 'kahwa2026');
  const t = tempPassword();
  assert.match(t, /^[a-z]{4}-[2-9]{4}-[a-z]{4}$/);
  assert.doesNotThrow(() => zPassword.parse(t));
  assert.notEqual(t, tempPassword());
});
