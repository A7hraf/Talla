const nf = new Intl.NumberFormat('en-US');
const nf3 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const df = new Intl.DateTimeFormat('ar-OM-u-nu-latn', { day: 'numeric', month: 'long', timeZone: 'Asia/Muscat' });
const dtf = new Intl.DateTimeFormat('ar-OM-u-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Muscat' });

export const n = (v) => nf.format(Math.round(Number(v) || 0));
export const omr = (v) => nf3.format(Number(v) || 0) + ' ر.ع';
export const date = (v) => (v ? df.format(new Date(v)) : '—');
export const dateTime = (v) => (v ? dtf.format(new Date(v)) : '—');

export function ago(v) {
  if (!v) return 'لم يزر بعد';
  const s = (Date.now() - new Date(v).getTime()) / 1000;
  if (s < 60) return 'الآن';
  if (s < 3600) return 'قبل ' + Math.floor(s / 60) + ' د';
  if (s < 86400) return 'قبل ' + Math.floor(s / 3600) + ' س';
  const d = Math.floor(s / 86400);
  if (d === 1) return 'أمس';
  return 'قبل ' + d + ' يوماً';
}

export const daysSince = (v) => (v ? Math.floor((Date.now() - new Date(v).getTime()) / 86400000) : null);

export const TX_LABEL = {
  join: 'انضم للبرنامج', visit: 'ختم زيارة', purchase: 'زيارة وفاتورة', reward_redeem: 'استبدال مكافأة',
  points_redeem: 'استبدال نقاط', cashback_redeem: 'استخدام كاش باك', adjust: 'تعديل يدوي', tier_up: 'ترقية فئة', referral_bonus: 'هدية دعوة صديق', birthday_gift: 'هدية عيد الميلاد'
};

export const TIER_CHIP = { regular: 'chip', premium: 'chip chip-sun', vip: 'chip chip-violet' };
