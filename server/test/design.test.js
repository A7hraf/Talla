import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDesign, styleFor, stripSvg, progressIndex, PRESETS, countUnit, STAMP_STYLES, SLOT_SHAPES, fieldRow } from '../../shared/design.js';
import { smartScore, segmentSql } from '../lib/smart.js';

test('old programs keep their story theme and get matching colours', () => {
  const d = normalizeDesign({}, { theme: 'cups', color: 'teal' });
  assert.equal(d.base.layout, 'story');
  assert.equal(d.base.theme, 'cups');
  assert.equal(d.base.bg, PRESETS.teal.bg);
});

test('bad input is cleaned, tiers inherit what they do not set', () => {
  const d = normalizeDesign({ base: { layout: 'nope', bg: 'red', stampIcon: 'cup' }, tiers: { vip: { custom: true, bg: '#111111' }, 'Bad Key': { custom: true } }, front: ['points', 'hack', 'tier', 'stamps', 'reward'] });
  assert.equal(d.base.layout, 'story');
  assert.match(d.base.bg, /^#[0-9A-F]{6}$/i);
  assert.equal(styleFor(d, 'vip').bg, '#111111');
  assert.equal(styleFor(d, 'vip').stampIcon, 'cup');
  assert.equal(styleFor(d, 'regular').bg, d.base.bg);
  assert.ok(!d.tiers['Bad Key']);
  // old `front` lists move into fields.front; unknown entries are dropped and the list is capped at 4
  assert.deepEqual(d.fields.front, ['name', 'points', 'level', 'stamps']);
});

test('stamp grid draws one slot per stamp and a gift last', () => {
  const st = { ...normalizeDesign({}).base, layout: 'stamps', stampIcon: 'cup' };
  const svg = stripSvg(st, { stamps: 3, required: 8, rewards: 0 });
  assert.equal((svg.match(/stamps\/cup\.png/g) || []).length / 2, 7); // href + xlink:href per image
  assert.equal((svg.match(/stamps\/gift\.png/g) || []).length / 2, 1);
  assert.ok(!svg.includes('<script'));
});

test('progress picture index', () => {
  assert.equal(progressIndex(0, 10, 0), 0);
  assert.equal(progressIndex(9, 10, 0), 9);
  assert.equal(progressIndex(2, 10, 1), 10);
});

test('churn risk follows the customer’s own rhythm', () => {
  const now = Date.parse('2026-11-29T10:00:00Z');
  const weekly = { visits: 10, joined_at: '2026-09-20T10:00:00Z', last_visit_at: '2026-11-25T10:00:00Z' };
  assert.equal(smartScore(weekly, now).risk, 'low');
  assert.equal(smartScore({ ...weekly, last_visit_at: '2026-11-01T10:00:00Z', joined_at: '2026-08-01T10:00:00Z' }, now).risk, 'high');
  assert.equal(smartScore({ visits: 1, joined_at: '2026-11-01', last_visit_at: '2026-11-01' }, now).risk, 'new');
  assert.deepEqual(segmentSql('tag:VIP').params, ['VIP']);
  assert.equal(segmentSql('nonsense').sql, 'TRUE');
});

test('Arabic counts read naturally', () => {
  assert.equal(countUnit(1, 'زيارة'), '1 زيارة');
  assert.equal(countUnit(2, 'زيارة'), 'زيارتان');
  assert.equal(countUnit(5, 'زيارة'), '5 زيارات');
  assert.equal(countUnit(11, 'زيارة'), '11 زيارة');
  assert.equal(countUnit(3.5, 'ر.ع'), '3.500 ر.ع');
});

test('every stamp style and slot shape draws a clean strip with unique ids', () => {
  for (const stampStyle of STAMP_STYLES) for (const slotShape of SLOT_SHAPES) {
    const st = { ...normalizeDesign({}).base, layout: 'stamps', stampIcon: 'cup', stampStyle, slotShape };
    const a = stripSvg(st, { stamps: 4, required: 10, rewards: 1 }, { uid: 'a' });
    const b = stripSvg(st, { stamps: 4, required: 10, rewards: 1 }, { uid: 'b' });
    assert.ok(a.startsWith('<svg') && a.endsWith('</svg>'), stampStyle + '/' + slotShape);
    const ids = (s) => [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(ids(a).filter((x) => ids(b).includes(x)).length, 0, 'ids collide for ' + stampStyle);
    assert.ok(!a.includes('undefined') && !a.includes('NaN'), stampStyle + '/' + slotShape);
  }
});

test('custom fields the owner adds appear on the card', () => {
  const d = normalizeDesign({ fields: { header: 'points', front: ['name', 'c_wifi'], back: ['c_wifi'], custom: [{ id: 'c_wifi', label: 'واي فاي', value: 'alwaha2026' }] } });
  assert.deepEqual(d.fields.front, ['name', 'c_wifi']);
  const row = fieldRow('c_wifi', {}, { custom: d.fields.custom });
  assert.equal(row.value, 'alwaha2026');
});

import { MATERIAL_KEYS, materialSvg, FINISH_KEYS, TEMPLATES as TPL } from '../../shared/design.js';
import { cleanCanvas, cleanElement, presetLayout, LAYOUT_PRESETS, canvasAssetIds } from '../../shared/canvas.js';

test('every material draws without broken numbers at card and strip sizes', () => {
  const base = normalizeDesign({}).base;
  for (const m of MATERIAL_KEYS) for (const [W, H] of [[1125, 369], [1000, 1500], [300, 190]]) {
    const { defs, body } = materialSvg({ ...base, material: m, bg2: '#112233' }, W, H, { u: 'x' });
    const all = defs + body;
    assert.ok(!all.includes('NaN') && !all.includes('undefined'), m + ' ' + W);
  }
});

test('premium templates are complete styles and draw with every finish', () => {
  for (const t of TPL.filter((x) => x.group === 'premium')) {
    const st = normalizeDesign({ base: t.style }).base;
    assert.equal(st.material, t.style.material, t.id);
    for (const finish of FINISH_KEYS) {
      const svg = stripSvg({ ...st, finish }, { stamps: 3, required: 8, rewards: 0 }, { W: 600, H: 400, uid: 'q' });
      assert.ok(!svg.includes('NaN') && !svg.includes('undefined'), t.id + ' ' + finish);
    }
  }
  assert.equal(normalizeDesign({ base: { font: 'comic-sans', radius: 99, finish: 'plastic' } }).base.font, 'readex');
  assert.equal(normalizeDesign({ base: { radius: 99 } }).base.radius, 32);
});

test('free layout: bad elements are dropped, numbers clamped, list capped', () => {
  const c = cleanCanvas({ on: true, shape: 'hexagon', front: [
    { type: 'field', field: 'name', x: 999, y: -500, w: 0, size: 900, color: 'javascript:alert(1)', font: 'nope' },
    { type: 'field', field: 'password' }, { type: 'script' }, null,
    { type: 'text', text: 'x'.repeat(1000) }, { type: 'image', assetId: '../../etc/passwd' },
    ...Array.from({ length: 60 }, () => ({ type: 'box' }))
  ] });
  assert.equal(c.shape, 'pass');
  assert.equal(c.front.length, 40);
  const f = c.front[0];
  assert.equal(f.x, 120); assert.equal(f.y, -20); assert.equal(f.w, 1); assert.equal(f.size, 30); assert.equal(f.color, 'fg'); assert.equal(f.font, '');
  assert.equal(c.front[1].text.length, 240);
  assert.equal(c.front[2].assetId, null);
  assert.equal(cleanElement({ type: 'field', field: 'c_wifi' }, new Set(['c_wifi'])).field, 'c_wifi');
  assert.deepEqual(canvasAssetIds({ front: [{ type: 'image', assetId: 'abcdef12' }], back: [] }), ['abcdef12']);
});

test('every ready-made layout survives cleaning and stays on the card', () => {
  for (const k of Object.keys(LAYOUT_PRESETS)) {
    const L = presetLayout(k, { front: ['name', 'level', 'points'], back: ['hours', 'phone'] });
    const c = cleanCanvas({ on: true, ...L });
    const H = L.shape === 'card' ? 63 : 150;
    assert.equal(c.front.length, L.front.length, k);
    for (const e of [...c.front, ...c.back]) assert.ok(e.x >= -1 && e.x + e.w <= 101 && e.y >= -1 && e.y + e.h <= H + 1, k + ' ' + e.type + ' off the card');
    assert.ok(c.front.some((e) => e.type === 'qr') || c.back.some((e) => e.type === 'qr'), k + ' has a QR code');
  }
});
