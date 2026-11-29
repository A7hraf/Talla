// Card design: one module shared by the server (Apple pass, API) and the browser (preview, web card).
// A program's design has a base style (the first level) and optional per-level overrides, plus the card's fields.

export const LAYOUTS = ['story', 'stamps', 'banner'];
export const STORY_THEMES = ['house', 'cups', 'karak', 'burger', 'pizza', 'juice', 'icecream', 'cake', 'perfume', 'garden', 'gym', 'laundry', 'car', 'custom'];
export const HOUSE_COLORS = ['teal', 'coral', 'blue'];
export const STAMP_ICONS = ['cup', 'karak', 'dallah', 'bean', 'dates', 'burger', 'pizza', 'juice', 'icecream', 'donut', 'croissant', 'cookie', 'cake',
  'perfume', 'incense', 'flower', 'scissors', 'shirt', 'dumbbell', 'car', 'paw', 'bag', 'gift', 'heart', 'star', 'crown', 'diamond', 'mascot'];
export const STAMP_STYLES = ['3d', 'ink', 'coin', 'flat', 'logo'];
export const SLOT_SHAPES = ['circle', 'rounded', 'hexagon', 'badge', 'star', 'heart'];
export const PATTERNS = ['none', 'dots', 'islamic', 'waves', 'grid', 'diamonds', 'sparkle'];

/** Everything a shop can show on the card. Dynamic values come from the member's card. */
export const FIELD_DEFS = {
  name: { label: 'العضو' }, level: { label: 'المستوى' }, levelNo: { label: 'المستوى' }, nextLevel: { label: 'المستوى التالي' },
  points: { label: 'النقاط' }, pointsValue: { label: 'قيمة النقاط' }, stamps: { label: 'الأختام' }, reward: { label: 'المكافأة' },
  cashback: { label: 'كاش باك' }, visits: { label: 'الزيارات' }, cards: { label: 'بطاقات مكتملة' }, memberSince: { label: 'عضو منذ' },
  perk: { label: 'ميزة مستواك' }, code: { label: 'رقم البطاقة' },
  about: { label: 'عن المحل', info: true }, hours: { label: 'ساعات العمل', info: true }, phone: { label: 'الهاتف', info: true },
  whatsapp: { label: 'واتساب', info: true }, website: { label: 'الموقع', info: true }, instagram: { label: 'إنستغرام', info: true },
  terms: { label: 'الشروط', info: true }, branches: { label: 'الفروع' }, link: { label: 'بطاقتك على الإنترنت' }
};
export const FRONT_FIELDS = ['name', 'level', 'levelNo', 'nextLevel', 'points', 'pointsValue', 'stamps', 'reward', 'cashback', 'visits', 'cards', 'memberSince', 'perk', 'code'];
export const BACK_FIELDS = ['nextLevel', 'perk', 'about', 'hours', 'phone', 'whatsapp', 'website', 'instagram', 'branches', 'terms', 'visits', 'cards', 'memberSince', 'link'];
export const HEADER_FIELDS = ['stamps', 'points', 'level', 'reward', 'none'];

const HEX = /^#[0-9a-fA-F]{6}$/;
const ID = /^[A-Za-z0-9_-]{6,40}$/;

/** Ready-made colour schemes: card background, text, labels, stamp background (2 stops), stamp colour. */
export const PRESETS = {
  teal: { bg: '#0A4F4E', fg: '#FFFFFF', label: '#9FD6CF', stampBg: '#0E7C7B', stampBg2: '#0A4F4E', slot: '#FFFFFF' },
  coral: { bg: '#7A2E22', fg: '#FFFFFF', label: '#FFC2A8', stampBg: '#FF6B5B', stampBg2: '#B23A2C', slot: '#FFFFFF' },
  sand: { bg: '#F3E6CF', fg: '#3A2A14', label: '#8A6A3A', stampBg: '#F8EEDC', stampBg2: '#E7D2AE', slot: '#7A4E1E' },
  midnight: { bg: '#141C2B', fg: '#FFFFFF', label: '#8FA3C7', stampBg: '#1F2C44', stampBg2: '#0E1422', slot: '#FFFFFF' },
  gold: { bg: '#17130C', fg: '#F7E7C1', label: '#C9A55A', stampBg: '#2A2216', stampBg2: '#0E0B07', slot: '#E8C77A' },
  silver: { bg: '#3E4A56', fg: '#FFFFFF', label: '#C9D3DD', stampBg: '#6B7987', stampBg2: '#3E4A56', slot: '#FFFFFF' },
  rose: { bg: '#7A2F4A', fg: '#FFFFFF', label: '#FFC4D4', stampBg: '#E45D7E', stampBg2: '#7A2F4A', slot: '#FFFFFF' },
  mint: { bg: '#CFEDE8', fg: '#10312F', label: '#3F6F6A', stampBg: '#E6F6F3', stampBg2: '#BFE3DD', slot: '#0E7C7B' },
  plum: { bg: '#3B1F4A', fg: '#FFFFFF', label: '#D2B6E6', stampBg: '#5C3474', stampBg2: '#2A1536', slot: '#FFFFFF' },
  forest: { bg: '#1F5130', fg: '#FFFFFF', label: '#BFE6B3', stampBg: '#3E9B5A', stampBg2: '#1F5130', slot: '#FFFFFF' },
  paper: { bg: '#FBF7EE', fg: '#2B2218', label: '#9A8467', stampBg: '#FBF7EE', stampBg2: '#F0E6D2', slot: '#B23A2C' },
  ocean: { bg: '#0B3B5C', fg: '#FFFFFF', label: '#9CCBEA', stampBg: '#1B6FA3', stampBg2: '#0B3B5C', slot: '#FFFFFF' }
};

const STORY_BG = { 'house-teal': 'teal', 'house-coral': 'coral', 'house-blue': 'midnight', cups: 'teal', car: 'midnight', cake: 'coral', perfume: 'gold', burger: 'coral', juice: 'forest', garden: 'rose', gym: 'midnight' };

export const BASE_STYLE = {
  layout: 'story', theme: 'house', houseColor: 'teal', stampIcon: 'cup', stampStyle: '3d', slotShape: 'circle', pattern: 'dots',
  bannerAssetId: null, stampImageAssetId: null, stampIconAssetId: null, rewardIconAssetId: null, storyAssetIds: [],
  ...PRESETS.teal
};

export const DEFAULT_FIELDS = { header: 'stamps', front: ['name', 'level', 'points'], back: ['nextLevel', 'perk', 'about', 'hours', 'phone', 'instagram', 'branches', 'terms', 'link'], custom: [] };

export const DEFAULT_DESIGN = {
  base: { ...BASE_STYLE },
  tiers: { premium: { custom: true, ...PRESETS.silver }, vip: { custom: true, ...PRESETS.gold } },
  logoAssetId: null, logoText: '',
  fields: DEFAULT_FIELDS
};

/** One-click looks: a whole style at once. */
export const TEMPLATES = [
  { id: 'story-cafe', name: 'قصة المقهى', style: { layout: 'story', theme: 'cups', ...PRESETS.teal } },
  { id: 'karak', name: 'كرك وضيافة', style: { layout: 'story', theme: 'karak', ...PRESETS.sand, fg: '#3A2A14' } },
  { id: 'classic-ink', name: 'ختم حبر كلاسيكي', style: { layout: 'stamps', stampStyle: 'ink', slotShape: 'circle', stampIcon: 'cup', pattern: 'none', ...PRESETS.paper } },
  { id: 'gold-coins', name: 'عملات ذهبية', style: { layout: 'stamps', stampStyle: 'coin', slotShape: 'circle', stampIcon: 'crown', pattern: 'islamic', ...PRESETS.gold } },
  { id: 'omani', name: 'نقش عُماني', style: { layout: 'stamps', stampStyle: '3d', slotShape: 'badge', stampIcon: 'dallah', pattern: 'islamic', ...PRESETS.teal } },
  { id: 'playful', name: 'مرح وملوّن', style: { layout: 'stamps', stampStyle: '3d', slotShape: 'rounded', stampIcon: 'donut', pattern: 'sparkle', ...PRESETS.rose } },
  { id: 'night', name: 'ليلي فاخر', style: { layout: 'stamps', stampStyle: 'flat', slotShape: 'hexagon', stampIcon: 'diamond', pattern: 'diamonds', ...PRESETS.midnight } },
  { id: 'fresh', name: 'منعش', style: { layout: 'story', theme: 'juice', ...PRESETS.forest } },
  { id: 'sweet', name: 'حلويات', style: { layout: 'story', theme: 'icecream', ...PRESETS.rose } },
  { id: 'pizza', name: 'بيتزا', style: { layout: 'story', theme: 'pizza', ...PRESETS.coral } },
  { id: 'scent', name: 'عطور وبخور', style: { layout: 'story', theme: 'perfume', ...PRESETS.gold } },
  { id: 'hearts', name: 'قلوب', style: { layout: 'stamps', stampStyle: '3d', slotShape: 'heart', stampIcon: 'heart', pattern: 'dots', ...PRESETS.plum } },
  { id: 'clean', name: 'نظيف وبسيط', style: { layout: 'stamps', stampStyle: 'flat', slotShape: 'circle', stampIcon: 'star', pattern: 'none', ...PRESETS.mint } },
  { id: 'laundry', name: 'مغسلة', style: { layout: 'story', theme: 'laundry', ...PRESETS.ocean } },
  { id: 'logo-stamp', name: 'شعارك كختم', style: { layout: 'stamps', stampStyle: 'logo', slotShape: 'rounded', pattern: 'grid', ...PRESETS.silver } },
  { id: 'gym', name: 'رياضة', style: { layout: 'story', theme: 'gym', ...PRESETS.midnight } }
];

const pick = (v, list, d) => (list.includes(v) ? v : d);
const hex = (v, d) => (HEX.test(v || '') ? v : d);
const aid = (v, d) => (typeof v === 'string' && ID.test(v) ? v : v === null ? null : d);

function cleanStyle(s = {}, fallback = BASE_STYLE) {
  return {
    layout: pick(s.layout, LAYOUTS, fallback.layout),
    theme: pick(s.theme, STORY_THEMES, fallback.theme),
    houseColor: pick(s.houseColor, HOUSE_COLORS, fallback.houseColor),
    stampIcon: pick(s.stampIcon, STAMP_ICONS, fallback.stampIcon),
    stampStyle: pick(s.stampStyle, STAMP_STYLES, fallback.stampStyle || '3d'),
    slotShape: pick(s.slotShape, SLOT_SHAPES, fallback.slotShape || 'circle'),
    pattern: pick(s.pattern, PATTERNS, fallback.pattern),
    bannerAssetId: aid(s.bannerAssetId, fallback.bannerAssetId),
    stampImageAssetId: aid(s.stampImageAssetId, fallback.stampImageAssetId),
    stampIconAssetId: aid(s.stampIconAssetId, fallback.stampIconAssetId ?? null),
    rewardIconAssetId: aid(s.rewardIconAssetId, fallback.rewardIconAssetId ?? null),
    storyAssetIds: Array.isArray(s.storyAssetIds) ? s.storyAssetIds.filter((x) => typeof x === 'string' && ID.test(x)).slice(0, 11) : (fallback.storyAssetIds || []),
    bg: hex(s.bg, fallback.bg), fg: hex(s.fg, fallback.fg), label: hex(s.label, fallback.label),
    stampBg: hex(s.stampBg, fallback.stampBg), stampBg2: hex(s.stampBg2, fallback.stampBg2), slot: hex(s.slot, fallback.slot)
  };
}

function cleanFields(f, legacy) {
  const src = f && typeof f === 'object' ? f : null;
  const custom = (src && Array.isArray(src.custom) ? src.custom : []).filter((c) => c && typeof c === 'object')
    .map((c) => ({ id: /^c_[a-z0-9]{3,12}$/.test(c.id || '') ? c.id : 'c_' + Math.random().toString(36).slice(2, 8), label: String(c.label || '').slice(0, 30), value: String(c.value || '').slice(0, 200) }))
    .filter((c) => c.label && c.value).slice(0, 8);
  const ok = new Set(custom.map((c) => c.id));
  const list = (arr, allowed, max) => (Array.isArray(arr) ? arr.filter((x, i) => (allowed.includes(x) || ok.has(x)) && arr.indexOf(x) === i).slice(0, max) : null);
  if (!src) {
    // Old designs had `front` + `showName`.
    const front = [...(legacy.showName !== false ? ['name'] : []), ...((legacy.front || ['tier', 'points']).map((x) => (x === 'tier' ? 'level' : x)))];
    return { ...DEFAULT_FIELDS, front: list(front, FRONT_FIELDS, 4) || DEFAULT_FIELDS.front };
  }
  return {
    header: pick(src.header, HEADER_FIELDS, 'stamps'),
    front: list(src.front, FRONT_FIELDS, 4) ?? DEFAULT_FIELDS.front,
    back: list(src.back, BACK_FIELDS, 20) ?? DEFAULT_FIELDS.back,
    custom
  };
}

/** Normalise whatever is stored (possibly old or partial) into a complete design. */
export function normalizeDesign(raw, legacy = {}) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const legacyBase = { theme: legacy.theme, houseColor: legacy.color };
  if (!d.base && legacy.theme) {
    const folder = legacy.theme === 'house' ? 'house-' + (legacy.color || 'teal') : legacy.theme;
    Object.assign(legacyBase, PRESETS[STORY_BG[folder] || 'teal']);
  }
  const base = cleanStyle({ ...legacyBase, ...(d.base || {}) }, BASE_STYLE);
  const tiers = {};
  for (const [k, v] of Object.entries(d.tiers || DEFAULT_DESIGN.tiers)) {
    if (!/^[a-z_]{2,20}$/.test(k) || !v || typeof v !== 'object') continue;
    tiers[k] = { custom: v.custom !== false, ...cleanStyle(v, base) };
  }
  return {
    base, tiers,
    logoAssetId: aid(d.logoAssetId, null),
    logoText: typeof d.logoText === 'string' ? d.logoText.slice(0, 30) : '',
    fields: cleanFields(d.fields, d)
  };
}

/** The style a member of this level sees: the level's own design if it has one, else the base. */
export function styleFor(design, tierKey) {
  const t = design.tiers && design.tiers[tierKey];
  return t && t.custom ? { ...design.base, ...t } : design.base;
}

export function storyFolder(style) {
  return style.theme === 'house' ? 'house-' + (style.houseColor || 'teal') : style.theme;
}

/** Index 0–10 of the story picture for the current progress (10 = reward ready). */
export function progressIndex(stamps, required, rewards) {
  if (rewards > 0) return 10;
  return Math.max(0, Math.min(9, Math.round((stamps / required) * 10)));
}

/** Image URL for a story card at a progress index, including a shop's own uploaded story pictures. */
export function storySrc(style, idx, asset = (id) => '/api/public/asset/' + id) {
  if (style.theme === 'custom') {
    const list = style.storyAssetIds || [];
    if (!list.length) return null;
    return asset(list[Math.round((Math.max(0, Math.min(10, idx)) / 10) * (list.length - 1))]);
  }
  return '/strips/' + storyFolder(style) + '/' + idx + '.jpg';
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function patternDefs(kind, color, u = '') {
  switch (kind) {
    case 'dots': return `<pattern id="pt${u}" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="17" cy="17" r="3" fill="${color}" opacity=".13"/></pattern>`;
    case 'grid': return `<pattern id="pt${u}" width="46" height="46" patternUnits="userSpaceOnUse"><path d="M46 0H0V46" fill="none" stroke="${color}" stroke-width="2" opacity=".1"/></pattern>`;
    case 'waves': return `<pattern id="pt${u}" width="120" height="40" patternUnits="userSpaceOnUse"><path d="M0 20c20-14 40-14 60 0s40 14 60 0" fill="none" stroke="${color}" stroke-width="3" opacity=".12"/></pattern>`;
    case 'sparkle': return `<pattern id="pt${u}" width="90" height="90" patternUnits="userSpaceOnUse"><path d="M20 8l3 9 9 3-9 3-3 9-3-9-9-3 9-3z M66 52l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="${color}" opacity=".16"/></pattern>`;
    case 'diamonds': return `<pattern id="pt${u}" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M30 4L56 30L30 56L4 30Z" fill="none" stroke="${color}" stroke-width="2" opacity=".12"/><circle cx="30" cy="30" r="3" fill="${color}" opacity=".14"/></pattern>`;
    case 'islamic': {
      // Eight-point star (khatam) lattice, a classic motif in Omani doors and plasterwork.
      const s = 80, c = s / 2, r1 = 26, r2 = 12;
      let star = '';
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2; const rr = i % 2 ? r2 : r1; star += (i ? 'L' : 'M') + (c + rr * Math.cos(a)).toFixed(1) + ' ' + (c + rr * Math.sin(a)).toFixed(1); }
      return `<pattern id="pt${u}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><path d="${star}Z" fill="none" stroke="${color}" stroke-width="2.2" opacity=".16"/>`
        + `<path d="M0 0L14 14M80 0L66 14M0 80L14 66M80 80L66 66" stroke="${color}" stroke-width="2" opacity=".12"/><rect x="${c - 6}" y="${c - 6}" width="12" height="12" transform="rotate(45 ${c} ${c})" fill="${color}" opacity=".12"/></pattern>`;
    }
    default: return '';
  }
}

/** SVG path for a stamp slot shape centred on (cx, cy) with radius r. */
export function shapePath(shape, cx, cy, r) {
  const poly = (n, rot = -Math.PI / 2, rIn = null) => {
    let d = '';
    const k = rIn ? n * 2 : n;
    for (let i = 0; i < k; i++) { const a = rot + (i / k) * Math.PI * 2; const rr = rIn && i % 2 ? rIn : r; d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1); }
    return d + 'Z';
  };
  switch (shape) {
    case 'rounded': { const s = r * 0.9, q = r * 0.32; return `M${cx - s + q} ${cy - s}H${cx + s - q}Q${cx + s} ${cy - s} ${cx + s} ${cy - s + q}V${cy + s - q}Q${cx + s} ${cy + s} ${cx + s - q} ${cy + s}H${cx - s + q}Q${cx - s} ${cy + s} ${cx - s} ${cy + s - q}V${cy - s + q}Q${cx - s} ${cy - s} ${cx - s + q} ${cy - s}Z`; }
    case 'hexagon': return poly(6, 0);
    case 'star': return poly(5, -Math.PI / 2, r * 0.6);
    case 'badge': { let d = ''; const n = 48; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const rr = r * (0.93 + 0.07 * Math.cos(a * 12)); d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1); } return d + 'Z'; }
    case 'heart': { const s = r / 1.05; return `M${cx} ${cy + s * 0.9}C${cx - s * 1.5} ${cy - s * 0.05} ${cx - s * 0.75} ${cy - s * 1.15} ${cx} ${cy - s * 0.45}C${cx + s * 0.75} ${cy - s * 1.15} ${cx + s * 1.5} ${cy - s * 0.05} ${cx} ${cy + s * 0.9}Z`; }
    default: return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  }
}

/**
 * The strip picture for the 'stamps' and 'banner' layouts as an SVG string (1125×369, Apple's @3x strip size).
 * `img(name)` maps a stamp icon name to an image href; `asset(id)` maps an uploaded asset id to an href.
 */
let _uid = 0;
export function stripSvg(style, { stamps = 0, required = 10, rewards = 0 }, { img = (n) => '/stamps/' + n + '.png', asset = (id) => '/api/public/asset/' + id, logo = null, uid = null } = {}) {
  const W = 1125, H = 369;
  const u = uid || 's' + (++_uid).toString(36);
  const ready = rewards > 0;
  const filled = ready ? required : Math.min(stamps, required);
  const bgImage = style.layout === 'banner' ? style.bannerAssetId : style.stampImageAssetId;
  const ink = style.slot;
  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`);
  parts.push(`<defs><linearGradient id="bgg${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${style.stampBg}"/><stop offset="1" stop-color="${style.stampBg2}"/></linearGradient>`
    + `<radialGradient id="glow${u}" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="coin${u}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#FFF1B8"/><stop offset=".45" stop-color="#F2C14E"/><stop offset="1" stop-color="#B07A1A"/></radialGradient>`
    + `<filter id="sh${u}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000" flood-opacity=".28"/></filter>`
    + `<filter id="gray${u}"><feColorMatrix type="saturate" values="0"/></filter>`
    + `<filter id="tintOn${u}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/><feFlood flood-color="${style.stampBg2}"/><feComposite in2="a" operator="in"/></filter>`
    + `<filter id="tintOff${u}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/><feFlood flood-color="${style.slot}"/><feComposite in2="a" operator="in"/></filter>`
    + `<filter id="inkf${u}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/>`
    + `<feFlood flood-color="${ink}"/><feComposite in2="a" operator="in" result="c"/><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/>`
    + `<feDisplacementMap in="c" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>`
    + `<filter id="emboss${u}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".3 .3 .3 0 .45  .25 .25 .25 0 .3  .1 .1 .1 0 .05  0 0 0 1 0"/></filter>`
    + patternDefs(style.pattern, style.slot, u) + '</defs>');
  parts.push(`<rect width="${W}" height="${H}" fill="url(#bgg${u})"/>`);
  if (bgImage) {
    parts.push(`<image href="${esc(asset(bgImage))}" xlink:href="${esc(asset(bgImage))}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>`);
    if (style.layout === 'stamps') parts.push(`<rect width="${W}" height="${H}" fill="${style.stampBg2}" opacity=".55"/>`);
  }
  if (style.pattern !== 'none' && style.layout === 'stamps') parts.push(`<rect width="${W}" height="${H}" fill="url(#pt${u})"/>`);
  if (style.layout === 'stamps' && style.stampStyle !== 'ink') parts.push(`<rect width="${W}" height="${H}" fill="url(#glow${u})"/>`);

  if (style.layout === 'banner') {
    const n = Math.min(required, 20), gap = 10, r = 14;
    const rowW = n * (2 * r) + (n - 1) * gap, x0 = (W - rowW) / 2 + r, y = H - 34;
    parts.push(`<rect x="${(W - rowW) / 2 - 22}" y="${y - r - 12}" width="${rowW + 44}" height="${2 * r + 24}" rx="${r + 12}" fill="#000" opacity=".38"/>`);
    for (let i = 0; i < n; i++) {
      const on = i < filled;
      parts.push(`<circle cx="${x0 + i * (2 * r + gap)}" cy="${y}" r="${r}" fill="${on ? style.slot : 'none'}" stroke="${style.slot}" stroke-width="3" opacity="${on ? 1 : 0.6}"/>`);
    }
    parts.push('</svg>');
    return parts.join('');
  }

  const rows = required > 7 ? 2 : 1;
  const perRow = Math.ceil(required / rows);
  const size = rows === 2 ? (perRow > 8 ? 112 : 128) : 170;
  const gapX = Math.min(28, (W - 80 - perRow * size) / Math.max(1, perRow - 1));
  const gridW = perRow * size + (perRow - 1) * gapX;
  const gapY = rows === 2 ? 26 : 0;
  const gridH = rows * size + (rows - 1) * gapY;
  const x0 = (W - gridW) / 2, y0 = (H - gridH) / 2;
  const iconHref = (last) => (last ? (style.rewardIconAssetId ? asset(style.rewardIconAssetId) : img('gift')) : style.stampStyle === 'logo' && logo ? logo : (style.stampIconAssetId ? asset(style.stampIconAssetId) : img(style.stampIcon)));
  for (let i = 0; i < required; i++) {
    const row = Math.floor(i / perRow), col = i % perRow;
    const inRow = row === rows - 1 ? required - perRow * (rows - 1) : perRow;
    const rowOffset = (perRow - inRow) * (size + gapX) / 2;
    const cx = W - (x0 + rowOffset + col * (size + gapX) + size / 2);   // RTL: first stamp on the right
    const cy = y0 + row * (size + gapY) + size / 2;
    const on = i < filled, last = i === required - 1;
    const R = size / 2 - 4;
    const path = shapePath(style.slotShape, cx, cy, R);
    const href = esc(iconHref(last));
    const rot = ((i * 37) % 24) - 12;
    if (style.stampStyle === 'ink') {
      parts.push(`<path d="${shapePath(style.slotShape, cx, cy, R - 4)}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-dasharray="6 7" opacity=".35"/>`);
      if (on) {
        const s = size * 0.62;
        parts.push(`<g transform="rotate(${rot} ${cx} ${cy})" opacity=".88" filter="url(#inkf${u})"><path d="${shapePath(style.slotShape, cx, cy, R - 6)}" fill="none" stroke="#000" stroke-width="6"/>`
          + `<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}"/></g>`);
      } else if (last) {
        const s = size * 0.5;
        parts.push(`<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" opacity=".4" filter="url(#gray${u})"/>`);
      }
      continue;
    }
    if (style.stampStyle === 'coin') {
      if (on) {
        parts.push(`<path d="${path}" fill="url(#coin${u})" filter="url(#sh${u})"/><path d="${shapePath(style.slotShape, cx, cy, R - 10)}" fill="none" stroke="#FFF6D0" stroke-width="3" opacity=".7"/>`);
        const s = size * 0.56;
        parts.push(`<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" filter="url(#emboss${u})" opacity=".95"/>`);
      } else {
        parts.push(`<path d="${path}" fill="${style.slot}" opacity=".12"/><path d="${shapePath(style.slotShape, cx, cy, R - 4)}" fill="none" stroke="${style.slot}" stroke-width="3" stroke-dasharray="10 9" opacity=".5"/>`);
        if (last) { const s = size * 0.5; parts.push(`<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" opacity=".45" filter="url(#gray${u})"/>`); }
      }
      continue;
    }
    if (style.stampStyle === 'flat') {
      parts.push(`<path d="${path}" fill="${style.slot}" opacity="${on ? 1 : 0.14}"/>`);
      if (!on) parts.push(`<path d="${shapePath(style.slotShape, cx, cy, R - 4)}" fill="none" stroke="${style.slot}" stroke-width="3" stroke-dasharray="10 9" opacity=".5"/>`);
      const s = size * 0.56;
      parts.push(`<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" filter="url(#${on ? 'tintOn' : 'tintOff'}${u})" opacity="${on ? 1 : 0.4}"/>`);
      continue;
    }
    // 3d and logo
    parts.push(`<path d="${path}" fill="${style.slot}" opacity="${on ? 0.96 : 0.14}"${on ? ` filter="url(#sh${u})"` : ''}/>`);
    if (!on) parts.push(`<path d="${shapePath(style.slotShape, cx, cy, R - 4)}" fill="none" stroke="${style.slot}" stroke-width="3" stroke-dasharray="10 9" opacity=".55"/>`);
    const s = size * (on ? 0.78 : 0.62) * (style.stampStyle === 'logo' && !last ? 0.82 : 1);
    parts.push(`<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}"${on ? '' : ` opacity=".35" filter="url(#gray${u})"`}/>`);
  }
  parts.push('</svg>');
  return parts.join('');
}

const fmtN = (v) => Math.round(Number(v) || 0).toLocaleString('en-US');
const PLURAL = { 'زيارة': ['زيارة', 'زيارتان', 'زيارات'], 'نقطة': ['نقطة', 'نقطتان', 'نقاط'], 'بطاقة': ['بطاقة', 'بطاقتان', 'بطاقات'] };
/** Arabic count + unit: 1 زيارة، 2 زيارتان، 3–10 زيارات، 11+ زيارة. */
export function countUnit(v, unit) {
  if (unit === 'ر.ع') return (Number(v) || 0).toFixed(3) + ' ر.ع';
  const n = Math.round(Number(v) || 0), f = PLURAL[unit];
  if (!f) return fmtN(n) + ' ' + unit;
  if (n === 2) return f[1];
  return fmtN(n) + ' ' + (n >= 3 && n <= 10 ? f[2] : f[0]);
}
const fmtOmr = (v) => (Number(v) || 0).toFixed(3) + ' ر.ع';
const fmtDate = (d) => { try { return new Date(d).toLocaleDateString('ar-OM', { year: 'numeric', month: 'short' }); } catch { return ''; } };

/** Label and value for one card field. `ctx` = { info, branches, link, custom }. Returns null when there's nothing to show. */
export function fieldRow(id, card, ctx = {}) {
  const custom = (ctx.custom || []).find((c) => c.id === id);
  if (custom) return { id, label: custom.label, value: custom.value };
  const def = FIELD_DEFS[id];
  if (!def) return null;
  const info = ctx.info || {};
  if (def.info) return info[id] ? { id, label: def.label, value: String(info[id]) } : null;
  const nt = card.nextTier;
  switch (id) {
    case 'name': return { id, label: def.label, value: card.name };
    case 'level': return { id, label: def.label, value: card.tierName || '' };
    case 'levelNo': return card.levels > 1 ? { id, label: def.label, value: (card.level || 1) + ' من ' + card.levels } : null;
    case 'nextLevel': return nt ? { id, label: def.label, value: 'باقي ' + countUnit(nt.remaining, nt.unit) + ' لـ' + nt.name } : (card.levels > 1 ? { id, label: def.label, value: 'وصلت لأعلى مستوى' } : null);
    case 'points': return { id, label: def.label, value: fmtN(card.points) };
    case 'pointsValue': return { id, label: def.label, value: fmtOmr(card.pointsValueOmr) };
    case 'stamps': return { id, label: def.label, value: (card.rewards ? card.stampsRequired : card.stamps) + '/' + card.stampsRequired };
    case 'reward': return { id, label: def.label, value: card.rewards > 0 ? 'جاهزة' : 'بعد ' + Math.max(0, card.stampsRequired - card.stamps) };
    case 'cashback': return { id, label: def.label, value: fmtOmr(card.cashback) };
    case 'visits': return { id, label: def.label, value: fmtN(card.visits) };
    case 'cards': return { id, label: def.label, value: fmtN(card.cardsCompleted) };
    case 'memberSince': return card.joinedAt ? { id, label: def.label, value: fmtDate(card.joinedAt) } : null;
    case 'perk': return card.perk ? { id, label: def.label, value: card.perk } : null;
    case 'code': return { id, label: def.label, value: card.code || '' };
    case 'branches': return ctx.branches && ctx.branches.length ? { id, label: def.label, value: ctx.branches.map((b) => b.name + (b.address ? ': ' + b.address : '')).join('\n') } : null;
    case 'link': return ctx.link ? { id, label: def.label, value: ctx.link } : null;
    default: return null;
  }
}

export const HEADER_LABEL = { stamps: 'الطلّات', points: 'النقاط', level: 'المستوى', reward: 'المكافأة' };
export function headerRow(id, card) {
  if (id === 'none') return null;
  const r = fieldRow(id === 'level' ? 'level' : id, card);
  return r ? { ...r, label: HEADER_LABEL[id] || r.label } : null;
}

/** Readable text colour on a background (for labels the shop didn't pick). */
export function contrastOn(bg) {
  const h = (bg || '#000000').slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.6 ? '#10312F' : '#FFFFFF';
}
