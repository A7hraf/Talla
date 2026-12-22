import { z } from 'zod';

/** Wrap async route handlers so errors reach the error middleware. */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}

// Field names people recognise, for validation messages (English comes from the dictionary like every other text).
const FIELD_NAMES = {
  name: 'الاسم', phone: 'رقم الهاتف', email: 'البريد', password: 'كلمة المرور', newPassword: 'كلمة المرور الجديدة', currentPassword: 'كلمة المرور الحالية',
  username: 'اسم المستخدم', businessName: 'اسم المحل', business_name: 'اسم المحل', ownerName: 'اسم صاحب المحل', ownerEmail: 'بريد الدخول',
  slug: 'رابط المحل', title: 'العنوان', message: 'نص الرسالة', body: 'النص', rewardText: 'نص المكافأة', amount: 'المبلغ', points: 'النقاط',
  code: 'الرمز', note: 'الملاحظة', notes: 'الملاحظات', birthday: 'تاريخ الميلاد', text: 'النص', label: 'العنوان', value: 'القيمة'
};
function issueText(issue) {
  // a message we wrote ourselves (in Arabic) already says what to fix
  if (/[\u0600-\u06FF]/.test(issue.message || '')) return issue.message;
  const key = issue.path[issue.path.length - 1];
  const f = FIELD_NAMES[key] || (key != null ? String(key) : 'المدخلات');
  if (issue.code === 'invalid_type' && issue.received === 'undefined') return `الحقل «${f}» مطلوب`;
  if (issue.code === 'too_small' && issue.type === 'string') return issue.minimum <= 1 ? `الحقل «${f}» مطلوب` : `«${f}»: ${issue.minimum} أحرف على الأقل`;
  if (issue.code === 'too_big' && issue.type === 'string') return `«${f}»: ${issue.maximum} حرفاً كحد أقصى`;
  if (issue.code === 'too_small') return `«${f}»: أقل قيمة ${issue.minimum}`;
  if (issue.code === 'too_big') return `«${f}»: أعلى قيمة ${issue.maximum}`;
  if (issue.code === 'invalid_string' && issue.validation === 'email') return `«${f}»: البريد غير صحيح`;
  return `«${f}»: قيمة غير صحيحة`;
}

export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new HttpError(400, 'invalid_input', issueText(r.error.issues[0]));
  }
  return r.data;
}

/** Normalise Omani phone numbers to +968XXXXXXXX; keep other international numbers as digits with +. */
export function normPhone(raw) {
  const d = String(raw || '').replace(/[^\d+]/g, '').replace(/^00/, '+');
  if (/^[79]\d{7}$/.test(d)) return '+968' + d;
  if (/^968\d{8}$/.test(d)) return '+' + d;
  if (/^\+\d{8,15}$/.test(d)) return d;
  return null;
}

export function slugify(s) {
  const base = String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 32);
  return base || 'shop';
}

export const zPhone = z.string().min(6).max(20);
export const zMoney = z.coerce.number().min(0).max(10000);
