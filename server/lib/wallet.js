// Apple Wallet (.pkpass) and Google Wallet ("Save to Google Wallet" link).
// Both switch on automatically once their credentials are set in the environment.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { config } from '../env.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.join(here, '..', 'assets', 'wallet');
const PUBLIC = path.join(here, '..', '..', 'web', 'public');

const PASS_BG = { 'house-teal': [10, 79, 78], 'house-coral': [74, 34, 34], 'house-blue': [22, 43, 71], cups: [10, 79, 78], car: [18, 59, 82], cake: [122, 58, 58], perfume: [75, 42, 31], burger: [122, 46, 34], juice: [31, 81, 48], garden: [122, 47, 74], gym: [29, 46, 64] };

export const appleReady = () => Boolean(config.apple.passTypeId && config.apple.teamId && config.apple.certPem && config.apple.keyPem && config.apple.wwdrPem);
export const googleReady = () => Boolean(config.google.issuerId && config.google.serviceAccountJson);

function folderOf(stripPath) { return stripPath.split('/')[2]; }

/** Apple only accepts PNG; our card pictures are JPEG, so convert in memory. */
function jpgToPng(file) {
  const raw = jpeg.decode(fs.readFileSync(file), { useTArray: true });
  const png = new PNG({ width: raw.width, height: raw.height });
  png.data = Buffer.from(raw.data);
  return PNG.sync.write(png);
}

export async function buildApplePass({ merchant, card, branches, baseUrl }) {
  if (!appleReady()) return null;
  const { PKPass } = await import('passkit-generator');
  const stripPng = jpgToPng(path.join(PUBLIC, card.strip));
  const files = {};
  for (const f of fs.readdirSync(ASSETS)) files[f] = fs.readFileSync(path.join(ASSETS, f));
  files['strip.png'] = stripPng; files['strip@2x.png'] = stripPng; files['strip@3x.png'] = stripPng;
  const [r, g, b] = PASS_BG[folderOf(card.strip)] || PASS_BG['house-teal'];
  files['pass.json'] = Buffer.from(JSON.stringify({
    formatVersion: 1,
    passTypeIdentifier: config.apple.passTypeId,
    teamIdentifier: config.apple.teamId,
    serialNumber: card.cardToken,
    organizationName: merchant.name,
    description: 'بطاقة ولاء ' + merchant.name,
    logoText: merchant.name,
    backgroundColor: `rgb(${r},${g},${b})`,
    foregroundColor: 'rgb(255,255,255)',
    labelColor: 'rgb(190,230,225)',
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
  const hero = baseUrl + card.strip;
  const payload = {
    iss: sa.client_email, aud: 'google', typ: 'savetowallet', origins: [baseUrl],
    payload: {
      loyaltyClasses: [{
        id: classId, issuerName: merchant.name, programName: 'طلّات ' + merchant.name, reviewStatus: 'UNDER_REVIEW',
        programLogo: { sourceUri: { uri: baseUrl + '/img/icon-512.png' } }, hexBackgroundColor: '#0A4F4E'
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
