// Uploaded images (logo, banner, stamp background). The browser resizes before upload; we validate and store bytes.
import { one, q, id } from '../db.js';
import { HttpError } from './util.js';

const MAX = 1.6 * 1024 * 1024;

function sniff(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  return null;
}

function dims(buf, mime) {
  try {
    if (mime === 'image/png') return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1], len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  } catch { /* unknown */ }
  return { width: null, height: null };
}

export async function saveAsset(merchantId, kind, dataUrl) {
  const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new HttpError(400, 'bad_image', 'الصورة يجب أن تكون PNG أو JPEG');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX) throw new HttpError(413, 'too_big', 'الصورة كبيرة. الحد 1.5 ميجابايت');
  const mime = sniff(buf);
  if (!mime) throw new HttpError(400, 'bad_image', 'الملف ليس صورة صالحة');
  const { width, height } = dims(buf, mime);
  const row = await one('INSERT INTO assets (id, merchant_id, kind, mime, data, width, height) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, kind, mime, width, height, created_at',
    [id(), merchantId, kind, mime, buf, width, height]);
  // keep the 12 most recent of each kind
  await q(`DELETE FROM assets WHERE merchant_id = $1 AND kind = $2 AND id NOT IN (SELECT id FROM assets WHERE merchant_id = $1 AND kind = $2 ORDER BY created_at DESC LIMIT $3)`, [merchantId, kind, kind === 'story' || kind === 'stamp' || kind === 'art' ? 40 : 12]);
  return row;
}

export const getAsset = (assetId) => one('SELECT id, merchant_id, mime, data FROM assets WHERE id = $1', [assetId]);
export const listAssets = (merchantId) => q('SELECT id, kind, mime, width, height, created_at FROM assets WHERE merchant_id = $1 ORDER BY created_at DESC', [merchantId]);
