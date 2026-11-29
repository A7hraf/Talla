// Free card layout: every element (field, text, logo, stamps, QR, box, chip…) sits where the shop drags it, on the front or the back.
// Units: the card is 100 wide; height is 150 (wallet pass, portrait) or 63 (bank card, landscape). Font sizes are % of card width.

import { FIELD_DEFS, FONT_KEYS } from './design.js';

export const CANVAS_SHAPES = {
  pass: { name: 'بطاقة محفظة (طولية)', w: 100, h: 150 },
  card: { name: 'بطاقة بنكية (عرضية)', w: 100, h: 63 }
};

export const EL_TYPES = {
  field: { name: 'حقل', w: 44, h: 9 },
  text: { name: 'نص', w: 60, h: 8 },
  title: { name: 'اسم المحل', w: 60, h: 8 },
  logo: { name: 'الشعار', w: 14, h: 9 },
  stamps: { name: 'الأختام', w: 92, h: 30 },
  progress: { name: 'شريط التقدّم', w: 84, h: 5 },
  qr: { name: 'رمز QR', w: 32, h: 32 },
  image: { name: 'صورة', w: 30, h: 20 },
  box: { name: 'مربع', w: 60, h: 20 },
  line: { name: 'خط فاصل', w: 70, h: 2 },
  chip: { name: 'شريحة ذهبية', w: 13, h: 10 },
  nfc: { name: 'رمز لاتلامسي', w: 5, h: 7 },
  level: { name: 'شارة المستوى', w: 26, h: 6.5 },
  list: { name: 'صندوق معلومات', w: 88, h: 40 },
  ornament: { name: 'زخرفة', w: 30, h: 6 }
};

export const BOX_STYLES = { none: 'بدون', soft: 'خلفية خفيفة', glass: 'زجاجي', solid: 'لون كامل', outline: 'إطار', foil: 'إطار معدني', pill: 'كبسولة' };
export const ORNAMENTS = { divider: 'فاصل بمعين', star8: 'نجمة ثمانية', crest: 'شعار دائري', corners: 'زوايا', dots: 'نقاط' };
export const PROGRESS_OF = { stamps: 'الأختام', level: 'المستوى القادم' };
const COLOR_KEYS = ['fg', 'label', 'accent', 'bg', 'bg2', 'white', 'black'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const ID = /^[A-Za-z0-9_-]{6,40}$/;
const MAX_EL = 40;

export const newId = () => 'e' + Math.random().toString(36).slice(2, 9);
const num = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n * 100) / 100)) : d; };
const color = (v, d) => (COLOR_KEYS.includes(v) || HEX.test(v || '') ? v : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

/** Clean one element; unknown fields and types are dropped, numbers are clamped. */
export function cleanElement(e, customIds = new Set()) {
  if (!e || typeof e !== 'object' || !EL_TYPES[e.type]) return null;
  const fieldOk = (f) => Boolean(FIELD_DEFS[f]) || customIds.has(f);
  const o = {
    id: /^e[a-z0-9]{3,12}$/.test(e.id || '') ? e.id : newId(), type: e.type,
    x: num(e.x, -20, 120, 5), y: num(e.y, -20, 170, 5), w: num(e.w, 1, 140, EL_TYPES[e.type].w), h: num(e.h, 0.5, 170, EL_TYPES[e.type].h),
    size: num(e.size, 1, 30, 3.6), weight: pick(Number(e.weight), [300, 400, 600, 800], 400), font: e.font && FONT_KEYS.includes(e.font) ? e.font : '',
    color: color(e.color, 'fg'), labelColor: color(e.labelColor, 'label'), align: pick(e.align, ['right', 'center', 'left'], 'right'),
    track: num(e.track, 0, 0.5, 0), box: pick(e.box, Object.keys(BOX_STYLES), 'none'), boxColor: color(e.boxColor, 'fg'), radius: num(e.radius, 0, 50, 8),
    opacity: num(e.opacity, 0.05, 1, 1), hidden: e.hidden === true, locked: e.locked === true,
    rot: Math.round(num(e.rot, -180, 180, 0))
  };
  if (e.type === 'field') { if (!fieldOk(e.field)) return null; o.field = e.field; o.label = e.label !== false; o.labelText = typeof e.labelText === 'string' ? e.labelText.slice(0, 30) : ''; }
  if (e.type === 'list') { o.fields = (Array.isArray(e.fields) ? e.fields : []).filter((f, i, a) => fieldOk(f) && a.indexOf(f) === i).slice(0, 14); o.label = e.label !== false; }
  if (e.type === 'text') o.text = typeof e.text === 'string' ? e.text.slice(0, 240) : 'نص';
  if (e.type === 'image') o.assetId = typeof e.assetId === 'string' && ID.test(e.assetId) ? e.assetId : null;
  if (e.type === 'image') o.fit = pick(e.fit, ['contain', 'cover'], 'contain');
  if (e.type === 'ornament') o.variant = pick(e.variant, Object.keys(ORNAMENTS), 'divider');
  if (e.type === 'progress') { o.of = pick(e.of, Object.keys(PROGRESS_OF), 'stamps'); o.label = e.label !== false; }
  if (e.type === 'qr') o.label = e.label !== false;
  if (e.type === 'stamps') o.bare = e.bare !== false;
  return o;
}

export function cleanCanvas(c, customIds = new Set()) {
  const src = c && typeof c === 'object' ? c : {};
  const side = (arr) => (Array.isArray(arr) ? arr : []).map((e) => cleanElement(e, customIds)).filter(Boolean).slice(0, MAX_EL);
  return { on: src.on === true, shape: pick(src.shape, Object.keys(CANVAS_SHAPES), 'pass'), front: side(src.front), back: side(src.back) };
}

/** Asset ids an element list uses (so the server can check they belong to the shop). */
export const canvasAssetIds = (c) => [...(c.front || []), ...(c.back || [])].filter((e) => e.type === 'image' && e.assetId).map((e) => e.assetId);

const E = (type, x, y, w, h, extra = {}) => ({ id: newId(), type, x, y, w, h, ...extra });

/** Ready-made layouts to start from. `fields` is the design's field config (for the back list). */
export const LAYOUT_PRESETS = {
  classic: { name: 'كلاسيكي', shape: 'pass' },
  luxury: { name: 'فاخر متمركز', shape: 'pass' },
  minimal: { name: 'بسيط', shape: 'pass' },
  info: { name: 'معلومات على الوجه', shape: 'pass' },
  bank: { name: 'بطاقة بنكية', shape: 'card' },
  bankClean: { name: 'بنكية بسيطة', shape: 'card' }
};

export function presetLayout(key, fields = {}) {
  const back = (fields.back && fields.back.length ? fields.back : ['nextLevel', 'perk', 'about', 'hours', 'phone', 'instagram', 'branches', 'terms']).slice(0, 12);
  const backPass = [E('title', 6, 5, 88, 8, { size: 4.8, weight: 600 }), E('list', 5, 16, 90, 124, { fields: back, box: 'soft', radius: 6, size: 3.3 })];
  const backCard = [E('qr', 6, 9, 30, 30, { label: true }), E('list', 41, 6, 54, 51, { fields: back.slice(0, 6), box: 'soft', radius: 5, size: 2.4 })];
  switch (key) {
    case 'luxury': return { shape: 'pass', front: [
      E('logo', 41, 6, 18, 11, { align: 'center' }),
      E('title', 8, 18.5, 84, 8, { size: 5.6, weight: 600, align: 'center' }),
      E('ornament', 30, 27.5, 40, 3, { variant: 'divider', color: 'accent' }),
      E('stamps', 5, 32, 90, 34, { bare: true }),
      E('level', 36, 68.5, 28, 6.5, { box: 'pill', boxColor: 'accent', color: 'bg', size: 3, weight: 600, align: 'center' }),
      E('field', 8, 78, 84, 8, { field: 'name', label: false, size: 5.2, weight: 600, align: 'center' }),
      E('field', 8, 87, 84, 6, { field: 'nextLevel', label: false, size: 3, align: 'center', color: 'label' }),
      E('qr', 35, 97, 30, 30, { label: false }),
      E('field', 25, 130, 50, 5, { field: 'code', label: false, size: 3, align: 'center', track: 0.25, color: 'label' }),
      E('field', 25, 137.5, 50, 6, { field: 'memberSince', label: true, labelText: 'عضو منذ', size: 2.6, align: 'center' })
    ], back: backPass };
    case 'minimal': return { shape: 'pass', front: [
      E('logo', 82, 5, 13, 8), E('title', 30, 5.5, 50, 7, { size: 4.2, weight: 600 }),
      E('field', 5, 5, 26, 8, { field: 'stamps', label: true, labelText: 'الطلّات', align: 'left', size: 4.4 }),
      E('stamps', 6, 19, 88, 40, { bare: true }),
      E('progress', 8, 62, 84, 4, { of: 'level', label: true, size: 2.8 }),
      E('field', 50, 73, 45, 9, { field: 'name', size: 4 }), E('field', 5, 73, 40, 9, { field: 'level', align: 'left', size: 4 }),
      E('qr', 34, 96, 32, 32, { label: true })
    ], back: backPass };
    case 'info': return { shape: 'pass', front: [
      E('logo', 84, 4, 11, 7), E('title', 30, 4.3, 52, 7, { size: 4.4, weight: 600 }),
      E('field', 5, 3.2, 24, 8, { field: 'stamps', labelText: 'الطلّات', align: 'left', size: 4.6 }),
      E('stamps', 0, 13, 100, 33, { bare: false, radius: 0 }),
      E('field', 52, 49, 43, 9, { field: 'name' }), E('field', 5, 49, 43, 9, { field: 'level', align: 'left' }),
      E('list', 5, 61, 90, 36, { fields: ['hours', 'phone', 'instagram'], box: 'glass', radius: 7, size: 3 }),
      E('qr', 36, 102, 28, 28, { label: true })
    ], back: backPass };
    case 'bank': return { shape: 'card', front: [
      E('logo', 85, 6, 10, 8), E('title', 40, 6.5, 43, 7, { size: 3.8, weight: 600 }),
      E('level', 5, 6.5, 20, 5.5, { box: 'outline', boxColor: 'accent', color: 'accent', size: 2.4, weight: 600, align: 'center', track: 0.1 }),
      E('chip', 6, 22, 12, 9.5), E('nfc', 20, 23.2, 4, 7),
      E('stamps', 30, 17, 66, 25, { bare: true }),
      E('field', 42, 47, 53, 7, { field: 'name', label: false, size: 4.2, weight: 600 }),
      E('field', 5, 47.5, 36, 6, { field: 'code', label: false, size: 3.6, align: 'left', track: 0.22 }),
      E('field', 5, 54.5, 36, 5, { field: 'memberSince', labelText: 'عضو منذ', size: 2.2, align: 'left', color: 'label' })
    ], back: backCard };
    case 'bankClean': return { shape: 'card', front: [
      E('logo', 6, 7, 12, 9), E('title', 50, 8, 45, 7, { size: 4, weight: 600 }),
      E('stamps', 5, 21, 90, 22, { bare: true }),
      E('field', 50, 49, 45, 9, { field: 'name', size: 3.6 }), E('field', 5, 49, 40, 9, { field: 'points', align: 'left', size: 3.6 })
    ], back: backCard };
    default: {
      const front = (fields.front && fields.front.length ? fields.front : ['name', 'level', 'points', 'nextLevel']).slice(0, 4);
      const head = fields.header && fields.header !== 'none' ? fields.header : null;
      return { shape: 'pass', front: [
        E('logo', 84, 4, 11, 7), E('title', 30, 4.3, 52, 7, { size: 4.4, weight: 600 }),
        ...(head ? [E('field', 5, 3.2, 24, 8, { field: head === 'level' ? 'level' : head, labelText: head === 'stamps' ? 'الطلّات' : '', align: 'left', size: 4.6 })] : []),
        E('stamps', 0, 13, 100, 33, { bare: false, radius: 0 }),
        ...front.map((f, i) => E('field', i % 2 ? 5 : 52, 50 + Math.floor(i / 2) * 11, 43, 9, { field: f, align: i % 2 ? 'left' : 'right' })),
        E('qr', 33, 80, 34, 34, { label: true })
      ], back: backPass };
    }
  }
}
