// Apple Wallet (.pkpass) and Google Wallet ("Save to Google Wallet" link).
// Both switch on automatically once their credentials are set in the environment.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import { config } from '../env.js';
import { stripPng, logoPng, iconPng } from './render.js';
import { fieldRow, headerRow, DEFAULT_FIELDS } from '../../shared/design.js';
import { tr } from './i18n.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.join(here, '..', 'assets', 'wallet');

export const appleReady = () => Boolean(config.apple.passTypeId && config.apple.teamId && config.apple.certPem && config.apple.keyPem && config.apple.wwdrPem);
export const googleReady = () => Boolean(config.google.issuerId && config.google.serviceAccountJson);


const rgb = (h) => 'rgb(' + [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',') + ')';

export async function buildApplePass({ merchant, card, branches, baseUrl, design }) {
  if (!appleReady()) return null;
  const { PKPass } = await import('passkit-generator');
  const style = card.style;
  const files = {};
  for (const f of fs.readdirSync(ASSETS)) files[f] = fs.readFileSync(path.join(ASSETS, f));
  const progress = { stamps: card.stamps, required: card.stampsRequired, rewards: card.rewards, index: card.stripIndex };
  const logoAssetId = design ? design.logoAssetId : null;
  files['strip.png'] = await stripPng(style, progress, 375, { logoAssetId });
  files['strip@2x.png'] = await stripPng(style, progress, 750, { logoAssetId });
  files['strip@3x.png'] = await stripPng(style, progress, 1125, { logoAssetId });
  if (design && design.logoAssetId) {
    for (const [n, s] of [['logo.png', 1], ['logo@2x.png', 2], ['logo@3x.png', 3]]) { const b = await logoPng(design.logoAssetId, s); if (b) files[n] = b; }
    for (const [n, s] of [['icon.png', 29], ['icon@2x.png', 58], ['icon@3x.png', 87]]) { const b = await iconPng(design.logoAssetId, s); if (b) files[n] = b; }
  }
  const info = merchant.info || {};
  const L = merchant.lang === 'en' ? 'en' : 'ar';
  files['pass.json'] = Buffer.from(JSON.stringify({
    formatVersion: 1,
    passTypeIdentifier: config.apple.passTypeId,
    teamIdentifier: config.apple.teamId,
    serialNumber: card.cardToken,
    organizationName: merchant.name,
    description: tr('بطاقة ولاء {0}', L).replace('{0}', merchant.name),
    logoText: (design && design.logoText) || merchant.name,
    backgroundColor: rgb(style.bg),
    foregroundColor: rgb(style.fg),
    labelColor: rgb(style.label),
    storeCard: {}
  }));
  const pass = new PKPass(files, {
    wwdr: config.apple.wwdrPem, signerCert: config.apple.certPem, signerKey: config.apple.keyPem,
    signerKeyPassphrase: process.env.APPLE_PASS_KEY_PASSPHRASE || undefined
  });
  // The shop decides what shows on the front and back of the card.
  const fields = (design && design.fields) || DEFAULT_FIELDS;
  const ctx = { info, custom: fields.custom, branches: branches.filter((x) => x.active), link: baseUrl + '/c/' + card.cardToken };
  // field texts (units, money) follow the shop's language; nothing awaits in between, so the switch can't leak to another request
  const prevLang = globalThis.__TALLA_LANG;
  globalThis.__TALLA_LANG = L;
  try {
    const h = headerRow(fields.header, card);
    if (h) pass.headerFields.push({ key: 'h_' + h.id, label: h.label, value: h.value });
    fields.front.map((f) => fieldRow(f, card, ctx)).filter(Boolean).forEach((f, k) => {
      (k < 2 ? pass.secondaryFields : pass.auxiliaryFields).push({ key: 'f_' + f.id, label: f.label, value: String(f.value).slice(0, 60) });
    });
    for (const f of fields.back.map((x) => fieldRow(x, card, ctx)).filter(Boolean)) pass.backFields.push({ key: 'b_' + f.id, label: f.label, value: String(f.value).slice(0, 500) });
  } finally { globalThis.__TALLA_LANG = prevLang; }
  pass.setBarcodes({ message: card.code, format: 'PKBarcodeFormatQR', messageEncoding: 'iso-8859-1', altText: card.code });
  const locs = branches.filter((x) => x.lat != null && x.lng != null && x.active).slice(0, 10)
    .map((x) => ({ latitude: x.lat, longitude: x.lng, relevantText: x.notify_text || tr('أنت قريب من {0}، طلّة؟', L).replace('{0}', merchant.name) }));
  if (locs.length) pass.setLocations(...locs);
  return pass.getAsBuffer();
}

export function googleSaveLink({ merchant, card, baseUrl }) {
  if (!googleReady()) return null;
  const sa = JSON.parse(config.google.serviceAccountJson);
  const L = merchant.lang === 'en' ? 'en' : 'ar';
  const issuer = config.google.issuerId;
  const classId = `${issuer}.talla_${merchant.slug.replace(/[^\w]/g, '_')}`;
  const objectId = `${issuer}.${card.cardToken}`;
  const hero = card.strip ? baseUrl + card.strip : baseUrl + '/api/public/card/' + card.cardToken + '/strip.png';
  const payload = {
    iss: sa.client_email, aud: 'google', typ: 'savetowallet', origins: [baseUrl],
    payload: {
      loyaltyClasses: [{
        id: classId, issuerName: merchant.name, programName: tr('طلّات {0}', L).replace('{0}', merchant.name), reviewStatus: 'UNDER_REVIEW',
        programLogo: { sourceUri: { uri: design && design.logoAssetId ? baseUrl + '/api/public/asset/' + design.logoAssetId : baseUrl + '/img/icon-512.png' } }, hexBackgroundColor: card.style.bg
      }],
      loyaltyObjects: [{
        id: objectId, classId, state: 'ACTIVE', accountId: card.code, accountName: card.name,
        loyaltyPoints: { label: tr('النقاط', L), balance: { int: card.points } },
        secondaryLoyaltyPoints: { label: tr('الطلّات', L), balance: { string: card.stamps + '/' + card.stampsRequired } },
        barcode: { type: 'QR_CODE', value: card.code, alternateText: card.code },
        heroImage: { sourceUri: { uri: hero } }
      }]
    }
  };
  const t = jwt.sign(payload, sa.private_key, { algorithm: 'RS256' });
  return 'https://pay.google.com/gp/v/save/' + t;
}
