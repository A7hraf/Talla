// Lists every Arabic sentence in the app and server, and reports which ones have no English yet.
// node scripts/i18n-extract.mjs            -> writes shared/i18n/keys.json, prints the missing count
// node scripts/i18n-extract.mjs --missing  -> prints the missing keys as JSON
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const babel = require('@babel/core');
const plugin = require('../web/i18n/babel-plugin.cjs');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const files = [];
const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (!/node_modules|dist|test|migrations|i18n$/.test(p)) walk(p); } else if (/\.(jsx?|mjs)$/.test(f.name)) files.push(p); } };
for (const d of ['web/src', 'shared', 'server']) walk(path.join(root, d));
const keys = new Set(), byFile = {};
for (const f of files) {
  const code = fs.readFileSync(f, 'utf8');
  if (!/[\u0600-\u06FF]/.test(code)) continue;
  const set = new Set();
  babel.transformSync(code, { filename: f, babelrc: false, configFile: false, presets: [], plugins: [[plugin, { collect: set }]], parserOpts: { plugins: ['jsx'] } });
  for (const k of set) keys.add(k);
  byFile[path.relative(root, f)] = [...set];
}
fs.writeFileSync(path.join(root, 'shared/i18n/keys.json'), JSON.stringify(byFile, null, 1));
let en = {}; try { en = JSON.parse(fs.readFileSync(path.join(root, 'shared/i18n/en.json'), 'utf8')); } catch { /* first run */ }
const missing = [...keys].filter((k) => !(k in en));
if (process.argv.includes('--missing')) console.log(JSON.stringify(missing, null, 0));
else console.log('keys', keys.size, 'missing', missing.length, 'unused', Object.keys(en).filter((k) => !keys.has(k)).length);
