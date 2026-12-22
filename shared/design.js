// Card design: one module shared by the server (Apple pass, API) and the browser (preview, web card).
// A program's design has a base style (the first level) and optional per-level overrides, plus the card's fields.

import { LINE_ICONS, LINE_ICON_KEYS } from './icons.js';
import { cleanCanvas } from './canvas.js';
import { FINISHES, FINISH_KEYS, MATERIALS, MATERIAL_KEYS, materialSvg, foilGradient } from './materials.js';
export { FINISHES, FINISH_KEYS, MATERIALS, MATERIAL_KEYS, materialSrc, materialSvg, materialDoc, frameSvg, foilGradient } from './materials.js';
export { LINE_ICONS } from './icons.js';

export const LAYOUTS = ['story', 'stamps', 'banner'];
export const STORY_THEMES = ['house', 'cups', 'karak', 'burger', 'pizza', 'juice', 'icecream', 'cake', 'perfume', 'garden', 'gym', 'laundry', 'car', 'custom'];
export const HOUSE_COLORS = ['teal', 'coral', 'blue'];
/** Icons that also exist as playful 3D clay renders (/stamps/<name>.png). */
export const CLAY_ICONS = ['cup', 'karak', 'dallah', 'bean', 'dates', 'burger', 'pizza', 'juice', 'icecream', 'donut', 'croissant', 'cookie', 'cake',
  'perfume', 'incense', 'flower', 'scissors', 'shirt', 'dumbbell', 'car', 'paw', 'bag', 'gift', 'heart', 'star', 'crown', 'diamond', 'mascot'];
export const STAMP_ICONS = [...new Set([...CLAY_ICONS, ...LINE_ICON_KEYS])];
const ICON_ALIAS = {};
/** Professional styles draw line icons or 3D metal medals; the rest are the playful set. */
export const STAMP_STYLES = ['medal', 'foil', 'emboss', 'seal', 'minimal', 'logo', '3d', 'ink', 'coin', 'flat'];
export const PRO_STYLES = new Set(['medal', 'foil', 'emboss', 'seal', 'minimal']);
export const FRAMES = ['none', 'hairline', 'double', 'corners', 'stitch'];

/** Card fonts (self-hosted, see web/src/fonts.css). `kind` describes the feel. */
export const FONTS = {
  readex: { name: 'ريدكس', family: "'Readex Pro'", kind: 'عصري' },
  plex: { name: 'بلكس', family: "'IBM Plex Sans Arabic'", kind: 'رسمي هادئ' },
  almarai: { name: 'المراعي', family: "'Almarai'", kind: 'واضح' },
  tajawal: { name: 'تجوّل', family: "'Tajawal'", kind: 'خفيف' },
  cairo: { name: 'القاهرة', family: "'Cairo'", kind: 'شائع' },
  kufi: { name: 'كوفي', family: "'Noto Kufi Arabic'", kind: 'كوفي حديث' },
  reem: { name: 'ريم كوفي', family: "'Reem Kufi'", kind: 'كوفي زخرفي (للعناوين)' },
  messiri: { name: 'المسيري', family: "'El Messiri'", kind: 'أنيق' },
  amiri: { name: 'أميري', family: "'Amiri'", kind: 'كلاسيكي فاخر' },
  naskh: { name: 'نسخ', family: "'Noto Naskh Arabic'", kind: 'نسخ تقليدي' },
  ruqaa: { name: 'رقعة', family: "'Aref Ruqaa'", kind: 'خط يدوي' },
  playfair: { name: 'Playfair', family: "'Playfair Display', 'Amiri'", kind: 'إنجليزي فاخر' }
};
export const FONT_KEYS = Object.keys(FONTS);
export const fontFamily = (k) => (FONTS[k] || FONTS.readex).family + ", 'Readex Pro', system-ui, sans-serif";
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
  font: 'readex', material: 'none', accent: '#C9A55A', finish: 'gold', bg2: null, frame: 'none', radius: 16, dim: 0,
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
  { id: 'royal-black', group: 'premium', name: 'أسود ملكي', style: { layout: 'stamps', material: 'guilloche', stampStyle: 'medal', finish: 'gold', slotShape: 'circle', stampIcon: 'crown', font: 'messiri', frame: 'hairline', radius: 18, bg: '#0D0D0F', bg2: '#1C1A17', fg: '#F6EEDB', label: '#C9A55A', accent: '#C9A55A', stampBg: '#151412', stampBg2: '#0B0B0C', slot: '#E2C27A', pattern: 'none' } },
  { id: 'black-leather', group: 'premium', name: 'جلد أسود مخيط', style: { layout: 'stamps', material: 'leather-black', stampStyle: 'medal', finish: 'gold', slotShape: 'circle', stampIcon: 'crown', font: 'amiri', frame: 'stitch', radius: 18, bg: '#141210', fg: '#F4ECDD', label: '#C9A55A', accent: '#D4AF6A', stampBg: '#1A1816', stampBg2: '#100E0C', slot: '#D4AF6A', pattern: 'none' } },
  { id: 'saddle', group: 'premium', name: 'جلد طبيعي', style: { layout: 'stamps', material: 'leather-tan', stampStyle: 'foil', finish: 'gold', slotShape: 'circle', stampIcon: 'feather', font: 'messiri', frame: 'stitch', radius: 18, bg: '#6A4126', fg: '#FFF4E6', label: '#F0D2A8', accent: '#F2D9A6', stampBg: '#70452A', stampBg2: '#55331D', slot: '#F2D9A6', pattern: 'none' } },
  { id: 'black-marble', group: 'premium', name: 'رخام أسود', style: { layout: 'stamps', material: 'marble-black', stampStyle: 'foil', finish: 'gold', slotShape: 'circle', stampIcon: 'cup', font: 'amiri', frame: 'none', radius: 16, bg: '#0E0E10', fg: '#F7F1E3', label: '#C9A55A', accent: '#D9B36A', stampBg: '#151517', stampBg2: '#0E0E10', slot: '#D9B36A', pattern: 'none' } },
  { id: 'platinum', group: 'premium', name: 'بلاتيني', style: { layout: 'stamps', material: 'titanium', stampStyle: 'medal', finish: 'silver', slotShape: 'circle', stampIcon: 'diamond', font: 'plex', frame: 'none', radius: 18, bg: '#3B4048', fg: '#FFFFFF', label: '#C5CCD6', accent: '#E3E7EC', stampBg: '#454B54', stampBg2: '#2E3238', slot: '#E3E7EC', pattern: 'none' } },
  { id: 'onyx', group: 'premium', name: 'أونكس', style: { layout: 'stamps', material: 'carbon', stampStyle: 'medal', finish: 'onyx', slotShape: 'circle', stampIcon: 'star', font: 'kufi', frame: 'corners', radius: 14, bg: '#111214', bg2: '#1E2024', fg: '#FFFFFF', label: '#B9A06A', accent: '#D9B36A', stampBg: '#17181B', stampBg2: '#0E0F11', slot: '#D9B36A', pattern: 'none' } },
  { id: 'white-marble', group: 'premium', name: 'رخام أبيض', style: { layout: 'stamps', material: 'marble', stampStyle: 'foil', finish: 'gold', slotShape: 'circle', stampIcon: 'flower', font: 'messiri', frame: 'none', radius: 18, bg: '#EFEDE8', fg: '#1E1E1E', label: '#8A7448', accent: '#B8913F', stampBg: '#F4F2EE', stampBg2: '#E6E2DA', slot: '#B8913F', pattern: 'none' } },
  { id: 'oman-dunes', group: 'premium', name: 'رمال عُمان', style: { layout: 'stamps', material: 'dunes', stampStyle: 'minimal', finish: 'champagne', slotShape: 'circle', stampIcon: 'dallah', font: 'messiri', frame: 'none', radius: 18, dim: 0.12, bg: '#B9773E', fg: '#FFFFFF', label: '#FFEBD2', accent: '#FFF4E2', stampBg: '#C88A50', stampBg2: '#9A5E2C', slot: '#FFF4E2', pattern: 'none' } },
  { id: 'emerald', group: 'premium', name: 'زمردي', style: { layout: 'stamps', material: 'guilloche', bg2: '#062B21', stampStyle: 'seal', finish: 'gold', slotShape: 'circle', stampIcon: 'leaf', font: 'amiri', frame: 'double', radius: 16, bg: '#0B4234', fg: '#FFFFFF', label: '#BFE3D2', accent: '#E2C27A', stampBg: '#0E4E3E', stampBg2: '#083327', slot: '#B98A2E', pattern: 'none' } },
  { id: 'burgundy', group: 'premium', name: 'عنابي', style: { layout: 'stamps', material: 'contour', bg2: '#2A0711', stampStyle: 'medal', finish: 'rose', slotShape: 'circle', stampIcon: 'perfume', font: 'messiri', frame: 'hairline', radius: 16, bg: '#4A0F1E', fg: '#FFF4EC', label: '#F0C6B5', accent: '#E8B5A4', stampBg: '#561426', stampBg2: '#3A0A17', slot: '#E8B5A4', pattern: 'none' } },
  { id: 'navy-silk', group: 'premium', name: 'كحلي ملكي', style: { layout: 'stamps', material: 'brushed', bg2: '#0A1122', stampStyle: 'medal', finish: 'gold', slotShape: 'circle', stampIcon: 'moon', font: 'plex', frame: 'none', radius: 18, bg: '#121D35', fg: '#FFFFFF', label: '#B9C6E4', accent: '#D9B36A', stampBg: '#18264A', stampBg2: '#0E1628', slot: '#D9B36A', pattern: 'none' } },
  { id: 'arabesque', group: 'premium', name: 'جص عربي', style: { layout: 'stamps', material: 'arabesque', stampStyle: 'emboss', finish: 'champagne', slotShape: 'circle', stampIcon: 'incense', font: 'naskh', frame: 'none', radius: 16, bg: '#E9E1D3', fg: '#2B241B', label: '#7D6A4C', accent: '#A8813D', stampBg: '#EFE8DC', stampBg2: '#E2D8C6', slot: '#A8813D', pattern: 'none' } },
  { id: 'banknote', group: 'premium', name: 'ورقة نقدية', style: { layout: 'stamps', material: 'guilloche', stampStyle: 'minimal', finish: 'champagne', slotShape: 'circle', stampIcon: 'bean', font: 'kufi', frame: 'none', radius: 14, bg: '#0F3D3A', bg2: '#0A2A28', fg: '#F3EEE2', label: '#9FC9BF', accent: '#D9C79B', stampBg: '#12423F', stampBg2: '#0A2A28', slot: '#D9C79B', pattern: 'none' } },
  { id: 'letterpress', group: 'premium', name: 'ورق فاخر', style: { layout: 'stamps', material: 'linen', stampStyle: 'emboss', finish: 'champagne', slotShape: 'circle', stampIcon: 'karak', font: 'amiri', frame: 'hairline', radius: 12, bg: '#F4EFE4', fg: '#2A2218', label: '#8C7556', accent: '#A8813D', stampBg: '#F4EFE4', stampBg2: '#EAE2D2', slot: '#A8813D', pattern: 'none' } },
  { id: 'midnight-aurora', group: 'premium', name: 'منتصف الليل', style: { layout: 'stamps', material: 'aurora', stampStyle: 'minimal', finish: 'silver', slotShape: 'rounded', stampIcon: 'sparkle', font: 'tajawal', frame: 'none', radius: 20, bg: '#0B1020', bg2: '#141B33', fg: '#FFFFFF', label: '#A9B4D9', accent: '#9FB4FF', stampBg: '#121933', stampBg2: '#0B1020', slot: '#9FB4FF', pattern: 'none' } },
  { id: 'contour-sand', group: 'premium', name: 'كنتور رملي', style: { layout: 'stamps', material: 'contour', stampStyle: 'foil', finish: 'copper', slotShape: 'circle', stampIcon: 'croissant', font: 'almarai', frame: 'none', radius: 18, bg: '#EADBC4', bg2: '#E0CBAE', fg: '#3A2A16', label: '#8A6A42', accent: '#A86B3A', stampBg: '#EFE3D0', stampBg2: '#DCC6A6', slot: '#A86B3A', pattern: 'none' } },
  { id: 'palm-shade', group: 'heritage', name: 'ظل النخيل', style: { layout: 'stamps', material: 'palm-shadow', stampStyle: 'medal', finish: 'champagne', slotShape: 'circle', stampIcon: 'dates', font: 'messiri', frame: 'none', radius: 18, bg: '#DCC4A6', fg: '#3B2A1A', label: '#7A5B3A', accent: '#9A7442', stampBg: '#D8BF9F', stampBg2: '#C9AE8B', slot: '#9A7442', pattern: 'none' } },
  { id: 'sadu', group: 'heritage', name: 'سدو', style: { layout: 'stamps', material: 'sadu', stampStyle: 'medal', finish: 'gold', slotShape: 'circle', stampIcon: 'dallah', font: 'messiri', frame: 'none', radius: 16, bg: '#5E1B17', bg2: '#3B0F0C', fg: '#FFF4E4', label: '#EBCB98', accent: '#E3B865', stampBg: '#6A221D', stampBg2: '#45120E', slot: '#E3B865', pattern: 'none' } },
  { id: 'desert-night', group: 'heritage', name: 'ليل الصحراء', style: { layout: 'stamps', material: 'night', stampStyle: 'medal', finish: 'gold', slotShape: 'circle', stampIcon: 'moon', font: 'amiri', frame: 'hairline', radius: 18, bg: '#0A1330', bg2: '#1C2654', fg: '#FFFFFF', label: '#C3CCEF', accent: '#E8CF8B', stampBg: '#101B40', stampBg2: '#0A1330', slot: '#E8CF8B', pattern: 'none' } },
  { id: 'mashrabiya', group: 'heritage', name: 'مشربية', style: { layout: 'stamps', material: 'mashrabiya', stampStyle: 'medal', finish: 'rose', slotShape: 'circle', stampIcon: 'incense', font: 'naskh', frame: 'none', radius: 16, bg: '#3A2517', bg2: '#20140C', fg: '#FFF1DC', label: '#E2C08F', accent: '#D9A25A', stampBg: '#432C1C', stampBg2: '#2A190F', slot: '#D9A25A', pattern: 'none' } },
  { id: 'oman-sea', group: 'heritage', name: 'بحر عُمان', style: { layout: 'stamps', material: 'waves', stampStyle: 'medal', finish: 'silver', slotShape: 'circle', stampIcon: 'fish', font: 'plex', frame: 'none', radius: 20, bg: '#0D4F66', bg2: '#06263A', fg: '#FFFFFF', label: '#A9DFEA', accent: '#E8F7FA', stampBg: '#0F5A73', stampBg2: '#083247', slot: '#E8F7FA', pattern: 'none' } },
  { id: 'story-cafe', group: 'playful', name: 'قصة المقهى', style: { layout: 'story', theme: 'cups', ...PRESETS.teal } },
  { id: 'karak', group: 'playful', name: 'كرك وضيافة', style: { layout: 'story', theme: 'karak', ...PRESETS.sand, fg: '#3A2A14' } },
  { id: 'classic-ink', group: 'classic', name: 'ختم حبر كلاسيكي', style: { layout: 'stamps', stampStyle: 'ink', slotShape: 'circle', stampIcon: 'cup', pattern: 'none', ...PRESETS.paper } },
  { id: 'gold-coins', group: 'classic', name: 'عملات ذهبية', style: { layout: 'stamps', stampStyle: 'coin', slotShape: 'circle', stampIcon: 'crown', pattern: 'islamic', ...PRESETS.gold } },
  { id: 'omani', group: 'classic', name: 'نقش عُماني', style: { layout: 'stamps', stampStyle: '3d', slotShape: 'badge', stampIcon: 'dallah', pattern: 'islamic', ...PRESETS.teal } },
  { id: 'playful', group: 'classic', name: 'مرح وملوّن', style: { layout: 'stamps', stampStyle: '3d', slotShape: 'rounded', stampIcon: 'donut', pattern: 'sparkle', ...PRESETS.rose } },
  { id: 'night', group: 'classic', name: 'ليلي فاخر', style: { layout: 'stamps', stampStyle: 'flat', slotShape: 'hexagon', stampIcon: 'diamond', pattern: 'diamonds', ...PRESETS.midnight } },
  { id: 'fresh', group: 'playful', name: 'منعش', style: { layout: 'story', theme: 'juice', ...PRESETS.forest } },
  { id: 'sweet', group: 'playful', name: 'حلويات', style: { layout: 'story', theme: 'icecream', ...PRESETS.rose } },
  { id: 'pizza', group: 'playful', name: 'بيتزا', style: { layout: 'story', theme: 'pizza', ...PRESETS.coral } },
  { id: 'scent', group: 'playful', name: 'عطور وبخور', style: { layout: 'story', theme: 'perfume', ...PRESETS.gold } },
  { id: 'hearts', group: 'classic', name: 'قلوب', style: { layout: 'stamps', stampStyle: '3d', slotShape: 'heart', stampIcon: 'heart', pattern: 'dots', ...PRESETS.plum } },
  { id: 'clean', group: 'classic', name: 'نظيف وبسيط', style: { layout: 'stamps', stampStyle: 'flat', slotShape: 'circle', stampIcon: 'star', pattern: 'none', ...PRESETS.mint } },
  { id: 'laundry', group: 'playful', name: 'مغسلة', style: { layout: 'story', theme: 'laundry', ...PRESETS.ocean } },
  { id: 'logo-stamp', group: 'classic', name: 'شعارك كختم', style: { layout: 'stamps', stampStyle: 'logo', slotShape: 'rounded', pattern: 'grid', ...PRESETS.silver } },
  { id: 'gym', group: 'playful', name: 'رياضة', style: { layout: 'story', theme: 'gym', ...PRESETS.midnight } }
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
    stampBg: hex(s.stampBg, fallback.stampBg), stampBg2: hex(s.stampBg2, fallback.stampBg2), slot: hex(s.slot, fallback.slot),
    font: pick(s.font, FONT_KEYS, fallback.font || 'readex'),
    material: pick(s.material, MATERIAL_KEYS, fallback.material || 'none'),
    accent: hex(s.accent, fallback.accent || '#C9A55A'),
    finish: pick(s.finish, FINISH_KEYS, fallback.finish || 'gold'),
    bg2: s.bg2 === null ? null : hex(s.bg2, fallback.bg2 ?? null),
    frame: pick(s.frame, FRAMES, fallback.frame || 'none'),
    radius: Number.isFinite(Number(s.radius)) && s.radius !== null && s.radius !== '' ? Math.max(0, Math.min(32, Math.round(Number(s.radius)))) : (fallback.radius ?? 16),
    dim: Number.isFinite(Number(s.dim)) && s.dim !== null && s.dim !== '' ? Math.max(0, Math.min(0.7, Number(s.dim))) : (fallback.dim ?? 0)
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
  const fields = cleanFields(d.fields, d);
  return {
    base, tiers,
    logoAssetId: aid(d.logoAssetId, null),
    logoText: typeof d.logoText === 'string' ? d.logoText.slice(0, 30) : '',
    fields,
    canvas: cleanCanvas(d.canvas, new Set(fields.custom.map((c) => c.id)))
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
const CLAY = new Set(CLAY_ICONS);
/** A line icon centred on (cx, cy), `size` px wide. */
export function lineIcon(key, cx, cy, size, attrs) {
  const k = LINE_ICONS[key] ? key : (ICON_ALIAS[key] || 'star');
  return `<g transform="translate(${(cx - size / 2).toFixed(1)} ${(cy - size / 2).toFixed(1)}) scale(${(size / 24).toFixed(3)})" fill="none" stroke-linecap="round" stroke-linejoin="round" ${attrs}>${LINE_ICONS[k]}</g>`;
}
/** Best grid for `n` slots in a W×H box: rows, per row and slot size. Prefers fewer rows unless more rows give clearly bigger stamps. */
function gridFor(n, W, H, pad) {
  let best = null;
  for (let rows = 1; rows <= Math.min(4, n); rows++) {
    const per = Math.ceil(n / rows), gx = 0.2, gy = 0.18;
    const size = Math.min((W - 2 * pad) / (per + (per - 1) * gx), (H - 2 * pad) / (rows + (rows - 1) * gy));
    if (!best || size > best.size * 1.12) best = { rows, per, size, gx: size * gx, gy: size * gy };
  }
  best.size = Math.min(best.size, 190 * (W / 1125) + 60);
  return best;
}

export function stripSvg(style, { stamps = 0, required = 10, rewards = 0 }, { img = (n) => '/stamps/' + n + '.png', asset = (id) => '/api/public/asset/' + id, logo = null, uid = null, W = 1125, H = 369, transparent = false, material = null } = {}) {
  const u = uid || 's' + (++_uid).toString(36);
  const ready = rewards > 0;
  const filled = ready ? required : Math.min(stamps, required);
  const bgImage = style.layout === 'banner' ? style.bannerAssetId : style.stampImageAssetId;
  const ink = style.slot, acc = style.accent || '#C9A55A', fin = FINISHES[style.finish] || FINISHES.gold;
  const pro = PRO_STYLES.has(style.stampStyle);
  const sc = W / 1125;
  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`);
  const mat = !transparent && style.material && style.material !== 'none' ? materialSvg(style, W, H, { u, photo: material }) : null;
  parts.push(`<defs><linearGradient id="bgg${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${style.stampBg}"/><stop offset="1" stop-color="${style.stampBg2}"/></linearGradient>`
    + `<radialGradient id="glow${u}" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="coin${u}" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#FFF1B8"/><stop offset=".45" stop-color="#F2C14E"/><stop offset="1" stop-color="#B07A1A"/></radialGradient>`
    + foilGradient('foil' + u, style.finish || 'gold')
    + `<filter id="sh${u}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="${(6 * sc + 1).toFixed(1)}" stdDeviation="${(7 * sc + 1).toFixed(1)}" flood-color="#000" flood-opacity=".28"/></filter>`
    + `<filter id="gray${u}"><feColorMatrix type="saturate" values="0"/></filter>`
    + `<filter id="soft${u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(4 * sc + 1).toFixed(1)}"/></filter>`
    + `<radialGradient id="glz${u}" cx=".34" cy=".26" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".35" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="edge${u}" cx=".5" cy=".5" r=".5"><stop offset=".72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>`
    + `<linearGradient id="well${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient>`
    + `<filter id="tintOn${u}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/><feFlood flood-color="${pro ? (style.stampStyle === 'minimal' ? style.bg : fin.ink) : style.stampBg2}"/><feComposite in2="a" operator="in"/></filter>`
    + `<filter id="tintOff${u}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/><feFlood flood-color="${pro ? acc : style.slot}"/><feComposite in2="a" operator="in"/></filter>`
    + `<filter id="inkf${u}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/>`
    + `<feFlood flood-color="${ink}"/><feComposite in2="a" operator="in" result="c"/><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/>`
    + `<feDisplacementMap in="c" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>`
    + `<filter id="emboss${u}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".3 .3 .3 0 .45  .25 .25 .25 0 .3  .1 .1 .1 0 .05  0 0 0 1 0"/></filter>`
    + (mat ? mat.defs : '') + patternDefs(style.pattern, style.slot, u) + '</defs>');
  if (!transparent) {
    parts.push(mat ? mat.body : `<rect width="${W}" height="${H}" fill="url(#bgg${u})"/>`);
    if (bgImage) {
      parts.push(`<image href="${esc(asset(bgImage))}" xlink:href="${esc(asset(bgImage))}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>`);
      if (style.layout === 'stamps') parts.push(`<rect width="${W}" height="${H}" fill="${style.stampBg2}" opacity=".55"/>`);
    }
    if (style.pattern !== 'none' && style.layout === 'stamps' && !mat) parts.push(`<rect width="${W}" height="${H}" fill="url(#pt${u})"/>`);
    if (style.layout === 'stamps' && !pro && style.stampStyle !== 'ink' && !mat) parts.push(`<rect width="${W}" height="${H}" fill="url(#glow${u})"/>`);
  }

  if (style.layout === 'banner' && !transparent) {
    const n = Math.min(required, 20), gap = 10 * sc, r = 14 * sc;
    const rowW = n * (2 * r) + (n - 1) * gap, x0 = (W - rowW) / 2 + r, y = H - 34 * sc;
    parts.push(`<rect x="${(W - rowW) / 2 - 22 * sc}" y="${y - r - 12 * sc}" width="${rowW + 44 * sc}" height="${2 * r + 24 * sc}" rx="${r + 12 * sc}" fill="#000" opacity=".38"/>`);
    for (let i = 0; i < n; i++) {
      const on = i < filled;
      parts.push(`<circle cx="${x0 + i * (2 * r + gap)}" cy="${y}" r="${r}" fill="${on ? style.slot : 'none'}" stroke="${style.slot}" stroke-width="${3 * sc}" opacity="${on ? 1 : 0.6}"/>`);
    }
    parts.push('</svg>');
    return parts.join('');
  }

  const g = gridFor(required, W, H, 40 * sc);
  const { rows, per: perRow, size } = g;
  const gridW = perRow * size + (perRow - 1) * g.gx, gridH = rows * size + (rows - 1) * g.gy;
  const x0 = (W - gridW) / 2, y0 = (H - gridH) / 2;
  const iconKey = (last) => (last ? 'gift' : style.stampIcon);
  const customHref = (last) => (last ? (style.rewardIconAssetId ? asset(style.rewardIconAssetId) : null) : (style.stampIconAssetId ? asset(style.stampIconAssetId) : null));
  const iconHref = (last) => customHref(last) || (last ? img('gift') : style.stampStyle === 'logo' && logo ? logo : img(style.stampIcon));
  const sw = (n) => (n * sc).toFixed(1);
  for (let i = 0; i < required; i++) {
    const row = Math.floor(i / perRow), col = i % perRow;
    const inRow = row === rows - 1 ? required - perRow * (rows - 1) : perRow;
    const rowOffset = (perRow - inRow) * (size + g.gx) / 2;
    const cx = W - (x0 + rowOffset + col * (size + g.gx) + size / 2);   // RTL: first stamp on the right
    const cy = y0 + row * (size + g.gy) + size / 2;
    const on = i < filled, last = i === required - 1;
    const R = size / 2 - 4 * sc;
    const path = shapePath(style.slotShape, cx, cy, R);
    const custom = customHref(last);
    const href = esc(iconHref(last));
    // a line icon, or the shop's uploaded icon tinted to match
    const drawIcon = (s_, attrs, tint) => (custom
      ? `<image href="${esc(custom)}" xlink:href="${esc(custom)}" x="${(cx - s_ / 2).toFixed(1)}" y="${(cy - s_ / 2).toFixed(1)}" width="${s_.toFixed(1)}" height="${s_.toFixed(1)}" filter="url(#${tint}${u})"/>`
      : lineIcon(iconKey(last), cx, cy, s_, attrs));
    const rot = ((i * 37) % 24) - 12;
    switch (style.stampStyle) {
      case 'coin':   // coins are struck as real metal medals now
      case 'medal': {
        if (on) {
          const s_ = size * 1.32, fk = fin.medal || 'gold';
          const mh = custom ? img('medal/' + fk + '/blank') : img('medal/' + fk + '/' + (LINE_ICONS[iconKey(last)] ? iconKey(last) : 'star'));
          parts.push(`<image href="${esc(mh)}" xlink:href="${esc(mh)}" x="${(cx - s_ / 2).toFixed(1)}" y="${(cy - s_ / 2).toFixed(1)}" width="${s_.toFixed(1)}" height="${s_.toFixed(1)}" filter="url(#sh${u})"/>`);
          if (custom) parts.push(`<image href="${esc(custom)}" xlink:href="${esc(custom)}" x="${(cx - size * 0.24).toFixed(1)}" y="${(cy - size * 0.24).toFixed(1)}" width="${(size * 0.48).toFixed(1)}" height="${(size * 0.48).toFixed(1)}" filter="url(#tintOn${u})" opacity=".85"/>`);
        } else {
          parts.push(`<circle cx="${cx}" cy="${cy}" r="${(R * 0.92).toFixed(1)}" fill="${style.slot}" opacity=".05"/><circle cx="${cx}" cy="${cy}" r="${(R * 0.92).toFixed(1)}" fill="none" stroke="url(#foil${u})" stroke-width="${sw(2.5)}" opacity=".55"/>`
            + `<circle cx="${cx}" cy="${cy}" r="${(R * 0.78).toFixed(1)}" fill="none" stroke="url(#foil${u})" stroke-width="${sw(1.2)}" opacity=".35"/>`);
          parts.push(drawIcon(size * 0.42, `stroke="url(#foil${u})" stroke-width="1.5" opacity="${last ? 0.6 : 0.32}"`, 'tintOff'));
        }
        continue;
      }
      case 'foil': {
        if (on) {
          parts.push(`<path d="${path}" fill="url(#foil${u})" filter="url(#sh${u})"/><path d="${shapePath(style.slotShape, cx, cy, R * 0.86)}" fill="none" stroke="${fin.ink}" stroke-width="${sw(1.2)}" opacity=".35"/>`);
          parts.push(drawIcon(size * 0.46, `stroke="${fin.ink}" stroke-width="1.6"`, 'tintOn'));
        } else {
          parts.push(`<path d="${path}" fill="none" stroke="url(#foil${u})" stroke-width="${sw(2)}" opacity=".6"/>`);
          parts.push(drawIcon(size * 0.42, `stroke="url(#foil${u})" stroke-width="1.4" opacity="${last ? 0.75 : 0.4}"`, 'tintOff'));
        }
        continue;
      }
      case 'minimal': {
        if (on) {
          parts.push(`<path d="${path}" fill="${acc}"/>`);
          parts.push(drawIcon(size * 0.46, `stroke="${style.bg}" stroke-width="1.7"`, 'tintOn'));
        } else {
          parts.push(`<path d="${path}" fill="none" stroke="${acc}" stroke-width="${sw(1.6)}" opacity=".55"/>`);
          parts.push(drawIcon(size * 0.42, `stroke="${acc}" stroke-width="1.5" opacity="${last ? 0.8 : 0.35}"`, 'tintOff'));
        }
        continue;
      }
      case 'emboss': {
        // blind emboss: tone on tone, raised by a light edge above and a shadow below
        const lift = sw(2.4), tone = style.stampBg2 || style.bg;
        const shape = (fill, dx, dy, op) => `<path d="${path}" transform="translate(${dx} ${dy})" fill="${fill}" opacity="${op}"/>`;
        if (on) {
          parts.push(shape('#000', lift, lift, 0.35) + shape('#fff', -lift, -lift, 0.28) + `<path d="${path}" fill="${tone}"/>`);
          const ic = (dx, dy, c, op) => `<g transform="translate(${dx} ${dy})" opacity="${op}">${drawIcon(size * 0.46, `stroke="${c}" stroke-width="1.8"`, 'tintOff')}</g>`;
          parts.push(ic(-1.2 * sc, -1.2 * sc, '#000', 0.4) + ic(1.2 * sc, 1.2 * sc, '#fff', 0.35) + `<g>${drawIcon(size * 0.46, `stroke="url(#foil${u})" stroke-width="1.8"`, 'tintOff')}</g>`);
        } else {
          parts.push(`<path d="${path}" fill="none" stroke="#000" stroke-width="${sw(1.5)}" opacity=".25" transform="translate(${lift} ${lift})"/><path d="${path}" fill="none" stroke="#fff" stroke-width="${sw(1.5)}" opacity=".18"/>`);
          if (last) parts.push(drawIcon(size * 0.4, `stroke="#fff" stroke-width="1.4" opacity=".3"`, 'tintOff'));
        }
        continue;
      }
      case 'seal': {
        // wax seal: irregular rim, inner ring, pressed icon
        let blob = '';
        for (let k = 0; k < 40; k++) {
          const a = (k / 40) * Math.PI * 2, rr = R * (0.9 + 0.05 * Math.sin(a * 7 + i) + 0.035 * Math.sin(a * 13 + i * 2));
          blob += (k ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1);
        }
        blob += 'Z';
        if (on) {
          const wax = style.slot;
          parts.push(`<path d="${blob}" fill="${wax}" filter="url(#sh${u})"/><path d="${blob}" fill="#fff" opacity=".14" transform="translate(${sw(-2)} ${sw(-2)}) scale(1)"/><path d="${blob}" fill="${wax}" transform="translate(${sw(1)} ${sw(1)})"/>`
            + `<circle cx="${cx}" cy="${cy}" r="${(R * 0.68).toFixed(1)}" fill="none" stroke="#000" stroke-width="${sw(2)}" opacity=".22"/><circle cx="${(cx - sc).toFixed(1)}" cy="${(cy - sc).toFixed(1)}" r="${(R * 0.68).toFixed(1)}" fill="none" stroke="#fff" stroke-width="${sw(1.2)}" opacity=".22"/>`);
          parts.push(`<g opacity=".38" transform="translate(${sw(1.2)} ${sw(1.2)})">${drawIcon(size * 0.42, `stroke="#000" stroke-width="1.9"`, 'tintOn')}</g>` + `<g opacity=".5">${drawIcon(size * 0.42, `stroke="#fff" stroke-width="1.3"`, 'tintOff')}</g>`);
        } else {
          parts.push(`<path d="${blob}" fill="none" stroke="${style.slot}" stroke-width="${sw(2)}" stroke-dasharray="${sw(8)} ${sw(7)}" opacity=".45"/>`);
          if (last) parts.push(drawIcon(size * 0.4, `stroke="${style.slot}" stroke-width="1.5" opacity=".55"`, 'tintOff'));
        }
        continue;
      }
      default: break;
    }
    const lineFallback = !custom && !(style.stampStyle === 'logo' && logo) && !CLAY.has(iconKey(last));
    if (style.stampStyle === 'ink') {
      parts.push(`<path d="${shapePath(style.slotShape, cx, cy, R - 4 * sc)}" fill="none" stroke="${ink}" stroke-width="${sw(2.5)}" stroke-dasharray="${sw(6)} ${sw(7)}" opacity=".35"/>`);
      if (on) {
        const s = size * 0.62;
        parts.push(`<g transform="rotate(${rot} ${cx} ${cy})" opacity=".88" filter="url(#inkf${u})"><path d="${shapePath(style.slotShape, cx, cy, R - 6 * sc)}" fill="none" stroke="#000" stroke-width="${sw(6)}"/>`
          + (lineFallback ? lineIcon(iconKey(last), cx, cy, s * 0.8, 'stroke="#000" stroke-width="1.8"') : `<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}"/>`) + '</g>');
      } else if (last) {
        const s = size * 0.5;
        parts.push(`<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" opacity=".4" filter="url(#gray${u})"/>`);
      }
      continue;
    }
    if (style.stampStyle === 'coin') {
      if (on) {
        parts.push(`<path d="${path}" fill="url(#coin${u})" filter="url(#sh${u})"/><path d="${shapePath(style.slotShape, cx, cy, R - 10 * sc)}" fill="none" stroke="#FFF6D0" stroke-width="${sw(3)}" opacity=".7"/>`);
        const s = size * 0.56;
        parts.push(lineFallback ? lineIcon(iconKey(last), cx, cy, s * 0.8, 'stroke="#7A5212" stroke-width="1.8"') : `<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" filter="url(#emboss${u})" opacity=".95"/>`);
      } else {
        parts.push(`<path d="${path}" fill="${style.slot}" opacity=".12"/><path d="${shapePath(style.slotShape, cx, cy, R - 4 * sc)}" fill="none" stroke="${style.slot}" stroke-width="${sw(3)}" stroke-dasharray="${sw(10)} ${sw(9)}" opacity=".5"/>`);
        if (last) { const s = size * 0.5; parts.push(`<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" opacity=".45" filter="url(#gray${u})"/>`); }
      }
      continue;
    }
    if (style.stampStyle === 'flat') {
      parts.push(`<path d="${path}" fill="${style.slot}" opacity="${on ? 1 : 0.14}"/>`);
      if (!on) parts.push(`<path d="${shapePath(style.slotShape, cx, cy, R - 4 * sc)}" fill="none" stroke="${style.slot}" stroke-width="${sw(3)}" stroke-dasharray="${sw(10)} ${sw(9)}" opacity=".5"/>`);
      const s = size * 0.56;
      parts.push(lineFallback ? lineIcon(iconKey(last), cx, cy, s * 0.85, `stroke="${on ? style.stampBg2 : style.slot}" stroke-width="1.8" opacity="${on ? 1 : 0.45}"`)
        : `<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" filter="url(#${on ? 'tintOn' : 'tintOff'}${u})" opacity="${on ? 1 : 0.4}"/>`);
      continue;
    }
    if (style.stampStyle === '3d' && !lineFallback) {
      // a glazed porcelain plate with a metal rim; the 3D object sits on it and breaks out of the frame
      if (on) {
        parts.push(`<ellipse cx="${cx}" cy="${(cy + R * 0.92).toFixed(1)}" rx="${(R * 0.78).toFixed(1)}" ry="${(R * 0.16).toFixed(1)}" fill="#000" opacity=".22" filter="url(#soft${u})"/>`
          + `<path d="${path}" fill="${style.slot}"/><path d="${path}" fill="url(#glz${u})"/><path d="${path}" fill="url(#edge${u})"/>`
          + `<path d="${path}" fill="none" stroke="url(#foil${u})" stroke-width="${sw(2.6)}"/>`
          + `<path d="${shapePath(style.slotShape, cx, cy, R - 6 * sc)}" fill="none" stroke="#fff" stroke-width="${sw(1)}" opacity=".35"/>`);
        const s3 = size * 0.9;
        parts.push(`<image href="${href}" xlink:href="${href}" x="${(cx - s3 / 2).toFixed(1)}" y="${(cy - s3 / 2 - size * 0.05).toFixed(1)}" width="${s3.toFixed(1)}" height="${s3.toFixed(1)}" filter="url(#sh${u})"/>`);
      } else {
        parts.push(`<path d="${path}" fill="#000" opacity=".16"/><path d="${path}" fill="url(#well${u})"/>`
          + `<path d="${path}" fill="none" stroke="url(#foil${u})" stroke-width="${sw(1.6)}" opacity=".4"/>`);
        const s3 = size * 0.56;
        parts.push(`<image href="${href}" xlink:href="${href}" x="${(cx - s3 / 2).toFixed(1)}" y="${(cy - s3 / 2).toFixed(1)}" width="${s3.toFixed(1)}" height="${s3.toFixed(1)}" opacity="${last ? 0.5 : 0.22}" filter="url(#gray${u})"/>`);
      }
      continue;
    }
    // logo (and 3d with a line icon)
    parts.push(`<path d="${path}" fill="${style.slot}" opacity="${on ? 0.96 : 0.14}"${on ? ` filter="url(#sh${u})"` : ''}/>`);
    if (!on) parts.push(`<path d="${shapePath(style.slotShape, cx, cy, R - 4 * sc)}" fill="none" stroke="${style.slot}" stroke-width="${sw(3)}" stroke-dasharray="${sw(10)} ${sw(9)}" opacity=".55"/>`);
    const s = size * (on ? 0.78 : 0.62) * (style.stampStyle === 'logo' && !last ? 0.82 : 1);
    parts.push(lineFallback ? lineIcon(iconKey(last), cx, cy, s * 0.7, `stroke="${style.stampBg2}" stroke-width="1.8" opacity="${on ? 1 : 0.4}"`)
      : `<image href="${href}" xlink:href="${href}" x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}"${on ? '' : ` opacity=".35" filter="url(#gray${u})"`}/>`);
  }
  parts.push('</svg>');
  return parts.join('');
}

const fmtN = (v) => Math.round(Number(v) || 0).toLocaleString('en-US');
const PLURAL = { 'زيارة': ['زيارة', 'زيارتان', 'زيارات'], 'نقطة': ['نقطة', 'نقطتان', 'نقاط'], 'بطاقة': ['بطاقة', 'بطاقتان', 'بطاقات'] };
/** Arabic count + unit: 1 زيارة، 2 زيارتان، 3–10 زيارات، 11+ زيارة. */
// English units, used when the web app runs in English (globalThis.__TALLA_LANG is set by web/src/i18n.js)
const EN_UNIT = { /* no-i18n */ 'نقطة': ['point', 'points'], 'ختم': ['stamp', 'stamps'], 'زيارة': ['visit', 'visits'], 'بطاقة': ['card', 'cards'], 'مكافأة': ['reward', 'rewards'] };
export function countUnit(v, unit) {
  if (globalThis.__TALLA_LANG === 'en') {
    if (unit === 'ر.ع' || unit === 'OMR') return 'OMR ' + (Number(v) || 0).toFixed(3);
    const k = Math.round(Number(v) || 0), w = EN_UNIT[unit];
    return w ? fmtN(k) + ' ' + w[k === 1 ? 0 : 1] : fmtN(k) + ' ' + unit;
  }
  if (unit === 'ر.ع') return (Number(v) || 0).toFixed(3) + ' ر.ع';
  const n = Math.round(Number(v) || 0), f = PLURAL[unit];
  if (!f) return fmtN(n) + ' ' + unit;
  if (n === 2) return f[1];
  return fmtN(n) + ' ' + (n >= 3 && n <= 10 ? f[2] : f[0]);
}
const fmtOmr = (v) => (globalThis.__TALLA_LANG === 'en' ? 'OMR ' + (Number(v) || 0).toFixed(3) : (Number(v) || 0).toFixed(3) + ' ر.ع');
const fmtDate = (d) => { try { return new Date(d).toLocaleDateString(globalThis.__TALLA_LANG === 'en' ? 'en-GB' : 'ar-OM', { year: 'numeric', month: 'short' }); } catch { return ''; } };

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
