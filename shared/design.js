// Card design: one module shared by the server (Apple pass, API) and the browser (preview, web card).
// A program's design has a base style (the Regular tier) and optional per-tier overrides.

export const LAYOUTS = ['story', 'stamps', 'banner'];
export const STORY_THEMES = ['house', 'cups', 'burger', 'juice', 'cake', 'perfume', 'garden', 'gym', 'car'];
export const HOUSE_COLORS = ['teal', 'coral', 'blue'];
export const STAMP_ICONS = ['cup', 'burger', 'juice', 'cake', 'perfume', 'flower', 'dumbbell', 'car', 'gift', 'heart', 'star', 'mascot'];
export const PATTERNS = ['none', 'dots', 'waves', 'grid', 'sparkle'];
export const FRONT_FIELDS = ['stamps', 'points', 'tier', 'cashback', 'name', 'reward'];

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Ready-made colour schemes: card background, text, labels, stamp background (2 stops). */
export const PRESETS = {
  teal: { bg: '#0A4F4E', fg: '#FFFFFF', label: '#9FD6CF', stampBg: '#0E7C7B', stampBg2: '#0A4F4E', slot: '#FFFFFF' },
  coral: { bg: '#7A2E22', fg: '#FFFFFF', label: '#FFC2A8', stampBg: '#FF6B5B', stampBg2: '#B23A2C', slot: '#FFFFFF' },
  sand: { bg: '#F3E6CF', fg: '#3A2A14', label: '#8A6A3A', stampBg: '#F8EEDC', stampBg2: '#E7D2AE', slot: '#FFFFFF' },
  midnight: { bg: '#141C2B', fg: '#FFFFFF', label: '#8FA3C7', stampBg: '#1F2C44', stampBg2: '#0E1422', slot: '#FFFFFF' },
  gold: { bg: '#17130C', fg: '#F7E7C1', label: '#C9A55A', stampBg: '#2A2216', stampBg2: '#0E0B07', slot: '#E8C77A' },
  silver: { bg: '#3E4A56', fg: '#FFFFFF', label: '#C9D3DD', stampBg: '#6B7987', stampBg2: '#3E4A56', slot: '#FFFFFF' },
  rose: { bg: '#7A2F4A', fg: '#FFFFFF', label: '#FFC4D4', stampBg: '#E45D7E', stampBg2: '#7A2F4A', slot: '#FFFFFF' },
  mint: { bg: '#CFEDE8', fg: '#10312F', label: '#3F6F6A', stampBg: '#E6F6F3', stampBg2: '#BFE3DD', slot: '#FFFFFF' },
  plum: { bg: '#3B1F4A', fg: '#FFFFFF', label: '#D2B6E6', stampBg: '#5C3474', stampBg2: '#2A1536', slot: '#FFFFFF' },
  forest: { bg: '#1F5130', fg: '#FFFFFF', label: '#BFE6B3', stampBg: '#3E9B5A', stampBg2: '#1F5130', slot: '#FFFFFF' }
};

/** Colours that suit each story picture (used when a shop hasn't chosen its own). */
const STORY_BG = { 'house-teal': 'teal', 'house-coral': 'coral', 'house-blue': 'midnight', cups: 'teal', car: 'midnight', cake: 'coral', perfume: 'gold', burger: 'coral', juice: 'forest', garden: 'rose', gym: 'midnight' };

export const BASE_STYLE = {
  layout: 'story', theme: 'house', houseColor: 'teal', stampIcon: 'cup', pattern: 'dots', bannerAssetId: null, stampImageAssetId: null,
  ...PRESETS.teal
};

export const DEFAULT_DESIGN = {
  base: { ...BASE_STYLE },
  tiers: {
    premium: { custom: true, ...PRESETS.silver },
    vip: { custom: true, ...PRESETS.gold }
  },
  logoAssetId: null,
  logoText: '',
  front: ['tier', 'points'],
  showName: true
};

const pick = (v, list, d) => (list.includes(v) ? v : d);
const hex = (v, d) => (HEX.test(v || '') ? v : d);

function cleanStyle(s = {}, fallback = BASE_STYLE) {
  return {
    layout: pick(s.layout, LAYOUTS, fallback.layout),
    theme: pick(s.theme, STORY_THEMES, fallback.theme),
    houseColor: pick(s.houseColor, HOUSE_COLORS, fallback.houseColor),
    stampIcon: pick(s.stampIcon, STAMP_ICONS, fallback.stampIcon),
    pattern: pick(s.pattern, PATTERNS, fallback.pattern),
    bannerAssetId: typeof s.bannerAssetId === 'string' ? s.bannerAssetId : (s.bannerAssetId === null ? null : fallback.bannerAssetId),
    stampImageAssetId: typeof s.stampImageAssetId === 'string' ? s.stampImageAssetId : (s.stampImageAssetId === null ? null : fallback.stampImageAssetId),
    bg: hex(s.bg, fallback.bg), fg: hex(s.fg, fallback.fg), label: hex(s.label, fallback.label),
    stampBg: hex(s.stampBg, fallback.stampBg), stampBg2: hex(s.stampBg2, fallback.stampBg2), slot: hex(s.slot, fallback.slot)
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
  const front = Array.isArray(d.front) ? d.front.filter((f) => FRONT_FIELDS.includes(f)).slice(0, 3) : DEFAULT_DESIGN.front;
  return {
    base, tiers,
    logoAssetId: typeof d.logoAssetId === 'string' ? d.logoAssetId : null,
    logoText: typeof d.logoText === 'string' ? d.logoText.slice(0, 30) : '',
    front: front.length ? front : DEFAULT_DESIGN.front,
    showName: d.showName !== false
  };
}

/** The style a member of this tier sees: the tier's own design if it has one, else the base. */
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

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function patternDefs(kind, color) {
  switch (kind) {
    case 'dots': return `<pattern id="pt" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="17" cy="17" r="3" fill="${color}" opacity=".13"/></pattern>`;
    case 'grid': return `<pattern id="pt" width="46" height="46" patternUnits="userSpaceOnUse"><path d="M46 0H0V46" fill="none" stroke="${color}" stroke-width="2" opacity=".1"/></pattern>`;
    case 'waves': return `<pattern id="pt" width="120" height="40" patternUnits="userSpaceOnUse"><path d="M0 20c20-14 40-14 60 0s40 14 60 0" fill="none" stroke="${color}" stroke-width="3" opacity=".12"/></pattern>`;
    case 'sparkle': return `<pattern id="pt" width="90" height="90" patternUnits="userSpaceOnUse"><path d="M20 8l3 9 9 3-9 3-3 9-3-9-9-3 9-3z M66 52l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="${color}" opacity=".16"/></pattern>`;
    default: return '';
  }
}

/**
 * The strip picture for the 'stamps' and 'banner' layouts as an SVG string (1125×369, Apple's @3x strip size).
 * `img(name)` maps a stamp icon name to an image href; `asset(id)` maps an uploaded asset id to an href.
 */
export function stripSvg(style, { stamps = 0, required = 10, rewards = 0 }, { img = (n) => '/stamps/' + n + '.png', asset = (id) => '/api/public/asset/' + id } = {}) {
  const W = 1125, H = 369;
  const ready = rewards > 0;
  const filled = ready ? required : Math.min(stamps, required);
  const bgImage = style.layout === 'banner' ? style.bannerAssetId : style.stampImageAssetId;
  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`);
  parts.push(`<defs><linearGradient id="bgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${style.stampBg}"/><stop offset="1" stop-color="${style.stampBg2}"/></linearGradient>`
    + `<radialGradient id="glow" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
    + `<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000" flood-opacity=".28"/></filter>`
    + `<filter id="gray"><feColorMatrix type="saturate" values="0"/></filter>`
    + patternDefs(style.pattern, style.slot) + '</defs>');
  parts.push(`<rect width="${W}" height="${H}" fill="url(#bgg)"/>`);
  if (bgImage) {
    parts.push(`<image href="${esc(asset(bgImage))}" xlink:href="${esc(asset(bgImage))}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>`);
    if (style.layout === 'stamps') parts.push(`<rect width="${W}" height="${H}" fill="${style.stampBg2}" opacity=".55"/>`);
  }
  if (style.pattern !== 'none' && style.layout === 'stamps') parts.push(`<rect width="${W}" height="${H}" fill="url(#pt)"/>`);
  if (style.layout === 'stamps') parts.push(`<rect width="${W}" height="${H}" fill="url(#glow)"/>`);

  if (style.layout === 'banner') {
    // A slim progress row over the shop's own picture.
    const n = Math.min(required, 20), gap = 10, r = 14;
    const rowW = n * (2 * r) + (n - 1) * gap, x0 = (W - rowW) / 2 + r, y = H - 34;
    parts.push(`<rect x="${(W - rowW) / 2 - 22}" y="${y - r - 12}" width="${rowW + 44}" height="${2 * r + 24}" rx="${r + 12}" fill="#000" opacity=".38"/>`);
    for (let i = 0; i < n; i++) {
      const on = i < filled;
      parts.push(`<circle cx="${x0 + i * (2 * r + gap)}" cy="${y}" r="${r}" fill="${on ? style.slot : 'none'}" stroke="${style.slot}" stroke-width="3" opacity="${on ? 1 : 0.6}"/>`);
    }
  } else {
    // Stamp grid: one or two rows of round slots; the last slot is the reward.
    const rows = required > 7 ? 2 : 1;
    const perRow = Math.ceil(required / rows);
    const size = rows === 2 ? 128 : 170;
    const gapX = Math.min(28, (W - 80 - perRow * size) / Math.max(1, perRow - 1));
    const gridW = perRow * size + (perRow - 1) * gapX;
    const gapY = rows === 2 ? 26 : 0;
    const gridH = rows * size + (rows - 1) * gapY;
    const x0 = (W - gridW) / 2, y0 = (H - gridH) / 2;
    for (let i = 0; i < required; i++) {
      const row = Math.floor(i / perRow), col = i % perRow;
      const inRow = row === rows - 1 ? required - perRow * (rows - 1) : perRow;
      const rowOffset = (perRow - inRow) * (size + gapX) / 2;
      // RTL: first stamp on the right
      const cx = W - (x0 + rowOffset + col * (size + gapX) + size / 2);
      const cy = y0 + row * (size + gapY) + size / 2;
      const on = i < filled;
      const last = i === required - 1;
      const icon = last ? 'gift' : style.stampIcon;
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${size / 2 - 4}" fill="${style.slot}" opacity="${on ? 0.96 : 0.14}"${on ? ' filter="url(#sh)"' : ''}/>`);
      if (!on) parts.push(`<circle cx="${cx}" cy="${cy}" r="${size / 2 - 8}" fill="none" stroke="${style.slot}" stroke-width="3" stroke-dasharray="10 9" opacity=".55"/>`);
      const s = size * (on ? 0.78 : 0.62);
      parts.push(`<image href="${esc(img(icon))}" xlink:href="${esc(img(icon))}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}"${on ? '' : ' opacity=".35" filter="url(#gray)"'}/>`);
    }
  }
  parts.push('</svg>');
  return parts.join('');
}

/** Readable text colour on a background (for labels the shop didn't pick). */
export function contrastOn(bg) {
  const h = (bg || '#000000').slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.6 ? '#10312F' : '#FFFFFF';
}
