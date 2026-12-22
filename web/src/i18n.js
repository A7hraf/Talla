// The app's language. Arabic is the source text; English comes from shared/i18n/en.json.
// Every Arabic string in the code is turned into t(…) at build time (web/i18n/babel-plugin.cjs).
import { createElement, Fragment } from 'react';
import en from '../../shared/i18n/en.json';

function saved() {
  try { const v = localStorage.getItem('talla_lang'); return v === 'ar' || v === 'en' ? v : null; } catch { return null; }
}
function pick() {
  const s = saved();
  if (s) return s;
  // card and join pages open in the shop's own language (the server puts it in a meta tag), so its texts and ours match
  const meta = document.querySelector('meta[name="talla-shop-lang"]')?.content;
  if (meta === 'ar' || meta === 'en') return meta;
  return 'ar';
}
/** True once the person has picked a language themselves. */
export const chosenLang = () => saved() != null;

export const LANG = typeof window === 'undefined' ? 'ar' : pick();
export const isEn = LANG === 'en';
export const DIR = isEn ? 'ltr' : 'rtl';
export const LOCALE = isEn ? 'en-GB' : 'ar-OM-u-nu-latn';
if (typeof document !== 'undefined') {
  document.documentElement.lang = LANG;
  document.documentElement.dir = DIR;
  globalThis.__TALLA_LANG = LANG;
  if (isEn) document.title = 'Talla · Loyalty cards in the wallet';
  try { document.cookie = 'talla_lang=' + LANG + '; path=/; max-age=31536000; samesite=lax'; } catch { /* ignore */ }
}

// "1 visits" → "1 visit": English templates are written for many, so a count of exactly one drops the plural s
const PLURALS = /(^|[^\d.,])1 (customer|visit|time|point|stamp|day|member|reward|message|hour|minute|card|branch|week|month|year|coupon|review|rating|shop|action|employee|cashier|request|level|offer)(e?s)\b/g;
const singular = (s) => (typeof s === 'string' ? s.replace(PLURALS, (m, pre, w) => pre + '1 ' + w) : s);

/** Translate a sentence; {0}, {1}… are filled from vals. Returns a string, or a fragment when a value is an element. */
export function t(key, vals) {
  const s = isEn ? (en[key] ?? key) : key;
  if (!vals || !vals.length) return s;
  if (vals.every((v) => v == null || typeof v !== 'object')) {
    const out = s.replace(/\{(\d+)\}/g, (_, i) => (vals[i] == null ? '' : vals[i]));
    return isEn ? singular(out) : out;
  }
  const parts = [];
  let last = 0;
  s.replace(/\{(\d+)\}/g, (m, i, off) => { parts.push(s.slice(last, off), vals[i] == null ? '' : vals[i]); last = off + m.length; return m; });
  parts.push(s.slice(last));
  return createElement(Fragment, null, ...parts.filter((p) => p !== ''));
}

export function setLang(l) {
  try { localStorage.setItem('talla_lang', l); } catch { /* ignore */ }
  try { document.cookie = 'talla_lang=' + l + '; path=/; max-age=31536000; samesite=lax'; } catch { /* ignore */ }
  window.location.reload();
}
