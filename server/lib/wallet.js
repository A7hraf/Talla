// Apple Wallet (.pkpass) and Google Wallet ("Save to Google Wallet" link).
// Both switch on automatically once their credentials are set in the environment.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import { config } from '../env.js';
import { stripPng, logoPng, iconPng } from './render.js';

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
  files['strip.png'] = await stripPng(style, progress, 375);
  files['strip@2x.png'] = await stripPng(style, progress, 750);
  files['strip@3x.png'] = await stripPng(style, progress, 1125);
  if (design && design.logoAssetId) {
    for (const [n, s] of [['logo.png', 1], ['logo@2x.png', 2], ['logo@3x.png', 3]]) { const b = await logoPng(design.logoAssetId, s); if (b) files[n] = b; }
    for (const [n, s] of [['icon.png', 29], ['icon@2x.png', 58], ['icon@3x.png', 87]]) { const b = await iconPng(design.logoAssetId, s); if (b) files[n] = b; }
  }
  const info = merchant.info || {};
  files['pass.json'] = Buffer.from(JSON.stringify({
    formatVersion: 1,
    passTypeIdentifier: config.apple.passTypeId,
    teamIdentifier: config.apple.teamId,
    serialNumber: card.cardToken,
    organizationName: merchant.name,
    description: 'بطاقة ولاء ' + merchant.name,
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
  pass.headerFields.push({ key: 'visits', label: 'الطلّات', value: card.stamps + '/' + card.stampsRequired });
  pass.secondaryFields.push({ key: 'member', label: 'العضو', value: card.name });
  pass.secondaryFields.push({ key: 'tier', label: 'الفئة', value: card.tierName });
  pass.auxiliaryFields.push({ key: 'points', label: 'النقاط', value: card.points });
  pass.auxiliaryFields.push({ key: 'reward', label: 'المكافأة', value: card.rewards > 0 ? 'جاهزة' : 'بعد ' + (card.stampsRequired - card.stamps) });
  if (card.nextTier) pass.backFields.push({ key: 'next', label: 'الفئة التالية', value: 'باقي ' + card.nextTier.remaining + ' نقطة لـ' + card.nextTier.name });
  pass.backFields.push({ key: 'link', label: 'بطاقتك', value: baseUrl + '/c/' + card.cardToken });
  const BACK = [['about', 'عن المحل'], ['hours', 'ساعات العمل'], ['phone', 'الهاتف'], ['whatsapp', 'واتساب'], ['website', 'الموقع'], ['instagram', 'إنستغرام'], ['terms', 'الشروط']];
  for (const [k, l] of BACK) if (info[k]) pass.backFields.push({ key: 'i_' + k, label: l, value: String(info[k]).slice(0, 500) });
  const addr = branches.filter((x) => x.active && x.address).map((x) => x.name + ': ' + x.address).join('\n');
  if (addr) pass.backFields.push({ key: 'branches', label: 'الفروع', value: addr });
  pass.setBarcodes({ message: card.code, format: 'PKBarcodeFormatQR', messageEncoding: 'iso-8859-1', altText: card.code });
  const locs = branches.filter((x) => x.lat != null && x.lng != null && x.active).slice(0, 10)
    .map((x) => ({ latitude: x.lat, longitude: x.lng, relevantText: x.notify_text || ('أنت قريب من ' + merchant.name + '، طلّة؟') }));
  if (locs.length) pass.setLocations(...locs);
  return pass.getAsBuffer();
}

export function googleSaveLink({ merchant, card, baseUrl }) {
  if (!googleReady()) return null;
  const sa = JSON.parse(config.google.serviceAccountJson);
  const issuer = config.google.issuerId;
  const classId = `${issuer}.talla_${merchant.slug.replace(/[^\w]/g, '_')}`;
  const objectId = `${issuer}.${card.cardToken}`;
  const hero = card.strip ? baseUrl + card.strip : baseUrl + '/api/public/card/' + card.cardToken + '/strip.png';
  const payload = {
    iss: sa.client_email, aud: 'google', typ: 'savetowallet', origins: [baseUrl],
    payload: {
      loyaltyClasses: [{
        id: classId, issuerName: merchant.name, programName: 'طلّات ' + merchant.name, reviewStatus: 'UNDER_REVIEW',
        programLogo: { sourceUri: { uri: design && design.logoAssetId ? baseUrl + '/api/public/asset/' + design.logoAssetId : baseUrl + '/img/icon-512.png' } }, hexBackgroundColor: card.style.bg
      }],
      loyaltyObjects: [{
        id: objectId, classId, state: 'ACTIVE', accountId: card.code, accountName: card.name,
        loyaltyPoints: { label: 'النقاط', balance: { int: card.points } },
        secondaryLoyaltyPoints: { label: 'الطلّات', balance: { string: card.stamps + '/' + card.stampsRequired } },
        barcode: { type: 'QR_CODE', value: card.code, alternateText: card.code },
        heroImage: { sourceUri: { uri: hero } }
      }]
    }
  };
  const t = jwt.sign(payload, sa.private_key, { algorithm: 'RS256' });
  return 'https://pay.google.com/gp/v/save/' + t;
}
