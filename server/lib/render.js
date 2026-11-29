// Server-side pictures: strip and logo PNGs for Apple Wallet, rendered from the same SVG as the web card.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { stripSvg, storyFolder, storySrc, MATERIALS } from '../../shared/design.js';
import { getAsset } from './assets.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, '..', '..', 'web', 'public');
const iconCache = new Map();

function iconData(name) {
  if (!iconCache.has(name)) {
    const f = path.join(PUBLIC, 'stamps', name + '.png');
    iconCache.set(name, fs.existsSync(f) ? 'data:image/png;base64,' + fs.readFileSync(f).toString('base64') : '');
  }
  return iconCache.get(name);
}

const matCache = new Map();
/** Photographic material as a data URI (the strip is rendered without network access). */
function materialData(key) {
  if (!MATERIALS[key] || !MATERIALS[key].photo) return null;
  if (!matCache.has(key)) {
    const f = path.join(PUBLIC, 'materials', key + '.jpg');
    matCache.set(key, fs.existsSync(f) ? 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64') : null);
  }
  return matCache.get(key);
}

async function assetData(assetId) {
  if (!assetId) return '';
  const a = await getAsset(assetId);
  return a ? 'data:' + a.mime + ';base64,' + a.data.toString('base64') : '';
}

export function svgToPng(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng();
}

/** PNG strip for a card at the given width (Apple: 375/750/1125). */
export async function stripPng(style, progress, width = 1125, { logoAssetId = null } = {}) {
  if (style.layout === 'story') {
    let href;
    if (style.theme === 'custom') {
      const src = storySrc(style, progress.index ?? 0, (id) => id);
      href = src ? await assetData(src) : '';
    } else {
      href = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(PUBLIC, 'strips', storyFolder(style), (progress.index ?? 0) + '.jpg')).toString('base64');
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1125" height="369"><rect width="1125" height="369" fill="${style.stampBg}"/>${href ? `<image href="${href}" width="1125" height="369" preserveAspectRatio="xMidYMid slice"/>` : ''}</svg>`;
    return svgToPng(svg, width);
  }
  const ids = [style.bannerAssetId, style.stampImageAssetId, style.stampIconAssetId, style.rewardIconAssetId, style.stampStyle === 'logo' ? logoAssetId : null].filter(Boolean);
  const data = {};
  for (const i of ids) data[i] = await assetData(i);
  const svg = stripSvg(style, progress, { img: iconData, asset: (i) => data[i] || '', logo: style.stampStyle === 'logo' && logoAssetId ? data[logoAssetId] : null, uid: 'p', material: materialData(style.material) });
  return svgToPng(svg, width);
}

/** Logo PNG fitted inside Apple's logo box (160×50 points) at a scale. */
export async function logoPng(assetId, scale = 3) {
  const a = assetId ? await getAsset(assetId) : null;
  if (!a) return null;
  const W = 160 * scale, H = 50 * scale;
  const href = 'data:' + a.mime + ';base64,' + a.data.toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><image href="${href}" x="0" y="0" width="${H * 3}" height="${H}" preserveAspectRatio="xMinYMid meet"/></svg>`;
  return svgToPng(svg, W);
}

/** Square icon PNG from the logo (Apple icon 29pt). */
export async function iconPng(assetId, size = 87) {
  const a = assetId ? await getAsset(assetId) : null;
  if (!a) return null;
  const href = 'data:' + a.mime + ';base64,' + a.data.toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" fill="#fff"/><image href="${href}" x="${size * 0.08}" y="${size * 0.08}" width="${size * 0.84}" height="${size * 0.84}" preserveAspectRatio="xMidYMid meet"/></svg>`;
  return svgToPng(svg, size);
}
