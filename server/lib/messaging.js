// WhatsApp messages. With WhatsApp Cloud API keys, messages are sent automatically;
// without them, Talla prepares a wa.me link the business can open and send by hand.
import { config } from '../env.js';
import { q, id } from '../db.js';

export const whatsappReady = () => Boolean(config.whatsappToken && config.whatsappPhoneId);

export function waLink(phone, body) {
  return 'https://wa.me/' + String(phone).replace(/\D/g, '') + '?text=' + encodeURIComponent(body);
}

async function sendViaApi(phone, body) {
  const res = await fetch(`https://graph.facebook.com/v21.0/${config.whatsappPhoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + config.whatsappToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: String(phone).replace(/\D/g, ''), type: 'text', text: { body } })
  });
  if (!res.ok) throw new Error('whatsapp ' + res.status + ' ' + (await res.text()).slice(0, 200));
}

export function personalise(text, customer, merchant) {
  return String(text || '')
    .replaceAll('{الاسم}', customer.name.split(' ')[0])
    .replaceAll('{name}', customer.name.split(' ')[0])
    .replaceAll('{المحل}', merchant.name)
    .replaceAll('{shop}', merchant.name)
    .replaceAll('{النقاط}', String(customer.points))
    .replaceAll('{points}', String(customer.points));
}

/** Queue or send one message per customer; returns a summary. */
export async function sendWhatsapp({ merchant, customers, text, campaignId = null }) {
  let sent = 0, links = 0, failed = 0;
  const out = [];
  for (const c of customers) {
    if (!c.whatsapp_opt_in) continue;
    const body = personalise(text, c, merchant);
    let status = 'link', link = waLink(c.phone, body);
    if (whatsappReady()) {
      try { await sendViaApi(c.phone, body); status = 'sent'; sent++; } catch (e) { status = 'failed'; failed++; console.error(e.message); }
    } else links++;
    await q('INSERT INTO messages (id, merchant_id, customer_id, campaign_id, channel, body, status, link) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [id(), merchant.id, c.id, campaignId, 'whatsapp', body, status, link]);
    out.push({ customerId: c.id, name: c.name, status, link });
  }
  return { sent, links, failed, total: out.length, items: out.slice(0, 200) };
}
