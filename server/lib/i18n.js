// Server-side English: the same dictionary as the web app (shared/i18n/en.json).
// Messages are written in Arabic; tr() turns a finished Arabic string into English, including ones with numbers or names
// in them, by matching keys that have {0}, {1}… as patterns.
import fs from 'node:fs';

const en = JSON.parse(fs.readFileSync(new URL('../../shared/i18n/en.json', import.meta.url), 'utf8'));
// sample names from the website's showcase cards: a real customer with the same name must keep it
for (const k of ['مقهى الواحة', 'مريم الحارثي', 'سالم العامري', 'خالد البلوشي', 'أحمد البلوشي', 'حلويات نزوى', 'لمعة للسيارات', 'و', 'ح', 'ل']) delete en[k];
const AR = /[\u0600-\u06FF]/;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = Object.keys(en).filter((k) => /\{\d+\}/.test(k) && AR.test(k.replace(/\{\d+\}/g, '')))
  .sort((a, b) => b.replace(/\{\d+\}/g, '').length - a.replace(/\{\d+\}/g, '').length)
  .map((k) => {
    const order = [];
    // a pattern whose fixed words are very short (like '{0} م' for 5 pm) only matches numbers, so it can't eat into a name
    const tiny = k.replace(/\{\d+\}/g, '').replace(/\s/g, '').length < 4;
    const src = '^' + k.split(/(\{\d+\})/).map((p) => { const m = p.match(/^\{(\d+)\}$/); if (m) { order.push(Number(m[1])); return tiny ? '([\\d.,:+\\-−%]+)' : '([\\s\\S]*?)'; } return esc(p); }).join('') + '$';
    return { re: new RegExp(src), order, out: en[k] };
  });

export function tr(s, lang, depth = 0) {
  if (lang !== 'en' || typeof s !== 'string' || !AR.test(s)) return s;
  if (en[s] != null) return en[s];
  const trimmed = s.trim();
  if (trimmed !== s && en[trimmed] != null) return s.replace(trimmed, en[trimmed]);
  for (const p of patterns) {
    const m = s.match(p.re);
    if (!m) continue;
    const vals = [];
    p.order.forEach((idx, i) => { vals[idx] = depth < 2 ? tr(m[i + 1], lang, depth + 1) : m[i + 1]; });
    return singular(p.out.replace(/\{(\d+)\}/g, (_, i) => (vals[i] == null ? '' : vals[i])));
  }
  return s;
}

const PLURALS = /(^|[^\d.,])1 (customer|visit|time|point|stamp|day|member|reward|message|hour|minute|card|branch|week|month|year|coupon|review|rating|shop|action|employee|cashier|request|level|offer)(e?s)\b/g;
const singular = (x) => x.replace(PLURALS, (m, pre, w) => pre + '1 ' + w);

/** The language a request asked for: the talla_lang cookie set by the web app, or an x-lang header. */
export function reqLang(req) {
  const h = req.headers['x-lang'];
  if (h === 'en' || h === 'ar') return h;
  const m = /(?:^|;\s*)talla_lang=(en|ar)/.exec(req.headers.cookie || '');
  return m ? m[1] : 'ar';
}

// Fields in API responses that carry text for people (never names, notes or other shop data).
const TEXT_KEYS = new Set(['message', 'title', 'body', 'text', 'summary', 'reply', 'hint', 'detail', 'label', 'desc', 'suggestions', 'breakdown', 'levelMetric', 'metricLabel', 'unit', 'why', 'action', 'cta']);
function walk(v, lang, key, depth) {
  if (depth > 6 || v == null) return v;
  if (typeof v === 'string') return TEXT_KEYS.has(key) ? tr(v, lang) : v;
  if (Array.isArray(v)) return key === 'suggestions' ? v.map((x) => (typeof x === 'string' ? tr(x, lang) : walk(x, lang, key, depth + 1))) : v.map((x) => walk(x, lang, key, depth + 1));
  if (typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = walk(x, lang, k, depth + 1); return o; }
  return v;
}

/** Express middleware: English requests get English messages and texts in their JSON answers. */
// Routes whose answers are written by the server for people to read (suggestions, the assistant, report labels).
// Everywhere else only the top-level message is translated, so shop data (labels, offer texts) is never rewritten.
const TEXT_ROUTES = /^\/api\/(ai\/|console\/(insights|dashboard|reports|assistant)\b|admin\/ai\/test)/;
export function i18nMiddleware(req, res, next) {
  req.lang = reqLang(req);
  if (req.lang !== 'en') return next();
  const json = res.json.bind(res);
  const deep = TEXT_ROUTES.test(req.originalUrl || req.url);
  res.json = (body) => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json(body);
    if (deep) return json(walk(body, 'en', '', 0));
    return json(typeof body.message === 'string' ? { ...body, message: tr(body.message, 'en') } : body);
  };
  next();
}

/** Translates every string in a value that is exactly a known default text; anything the shop wrote itself stays as it is. */
export function trDeep(v, lang, depth = 0) {
  if (lang !== 'en' || v == null || depth > 8) return v;
  if (typeof v === 'string') { const k = v.trim(); return Object.prototype.hasOwnProperty.call(en, k) ? en[k] : v; }
  if (Array.isArray(v)) return v.map((x) => trDeep(x, lang, depth + 1));
  if (typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = trDeep(x, lang, depth + 1); return o; }
  return v;
}
