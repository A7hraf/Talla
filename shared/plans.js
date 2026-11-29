// What a shop may use: features, limits and AI, set by the platform owner (plans + per-shop overrides),
// and what each employee may do, set by the shop owner within that.

export const FEATURES = {
  points: { name: 'النقاط والاستبدال', group: 'البرنامج' },
  cashback: { name: 'الكاش باك', group: 'البرنامج' },
  tiers: { name: 'المستويات', group: 'البرنامج' },
  rewards: { name: 'قائمة المكافآت', group: 'البرنامج' },
  referrals: { name: 'دعوة صديق', group: 'البرنامج' },
  birthday: { name: 'هدية عيد الميلاد', group: 'البرنامج' },
  coupons: { name: 'الكوبونات والعروض', group: 'التسويق' },
  campaigns: { name: 'حملات واتساب', group: 'التسويق' },
  automations: { name: 'الرسائل التلقائية', group: 'التسويق' },
  reviews: { name: 'التقييمات', group: 'التسويق' },
  reports: { name: 'التقارير المتقدمة', group: 'التحليل' },
  export: { name: 'تصدير واستيراد CSV', group: 'التحليل' },
  design: { name: 'التصميم المتقدم والتخطيط الحر', group: 'البطاقة' },
  uploads: { name: 'رفع الصور والأختام الخاصة', group: 'البطاقة' },
  wallet: { name: 'Apple وGoogle Wallet', group: 'البطاقة' },
  api: { name: 'الربط مع نظام الكاشير (API)', group: 'الربط' },
  ai: { name: 'المساعد الذكي', group: 'الذكاء' }
};
export const FEATURE_KEYS = Object.keys(FEATURES);

export const LIMITS = {
  staff: { name: 'الكاشيرات والموظفون', unit: 'موظف' },
  branches: { name: 'الفروع', unit: 'فرع' },
  customers: { name: 'الأعضاء', unit: 'عضو' }
};
export const LIMIT_KEYS = Object.keys(LIMITS);

/** What the assistant can do; each is switched on per shop by the platform owner. */
export const AI_CAPS = {
  insights: { name: 'التقارير والأرقام', desc: 'يجيب عن أرقام المحل: الزيارات، المبيعات، العودة، المستويات' },
  recommend: { name: 'التوصيات', desc: 'يقترح ما يفعله صاحب المحل لزيادة العودة والمبيعات' },
  howto: { name: 'المساعدة في الاستخدام', desc: 'يشرح كيف تُستخدم شاشات النظام' },
  customers: { name: 'بيانات العملاء', desc: 'يبحث عن عميل محدد ويعرض سجله' },
  marketing: { name: 'كتابة الرسائل والعروض', desc: 'يكتب نصوص الحملات والعروض' },
  actions: { name: 'تنفيذ المهام', desc: 'ينفّذ مهام مثل إنشاء كوبون أو تسجيل زيارة، بعد تأكيدك' }
};
export const AI_CAP_KEYS = Object.keys(AI_CAPS);

const ALL = Object.fromEntries(FEATURE_KEYS.map((k) => [k, true]));
const allCaps = (v) => Object.fromEntries(AI_CAP_KEYS.map((k) => [k, v]));

/** Default plans; the platform owner can edit them. null limit = unlimited. */
export const DEFAULT_PLANS = {
  basic: { name: 'أساسي', features: { ...ALL, cashback: false, rewards: false, campaigns: false, automations: false, reports: false, export: false, design: false, uploads: false, api: false, ai: false },
    limits: { staff: 2, branches: 1, customers: 500 }, ai: { enabled: false, monthlyMessages: 0, staffAccess: false, caps: allCaps(false) } },
  pro: { name: 'احترافي', features: { ...ALL, api: false },
    limits: { staff: 10, branches: 3, customers: 5000 }, ai: { enabled: true, monthlyMessages: 300, staffAccess: true, caps: { ...allCaps(true), customers: true } } },
  business: { name: 'أعمال', features: { ...ALL },
    limits: { staff: 50, branches: 20, customers: null }, ai: { enabled: true, monthlyMessages: 2000, staffAccess: true, caps: allCaps(true) } }
};

/** Everything an employee can be allowed to do on the cashier screen and with the assistant. */
export const STAFF_PERMS = {
  visit: { name: 'تسجيل زيارة', group: 'الكاشير' },
  register: { name: 'تسجيل عميل جديد', group: 'الكاشير' },
  redeemReward: { name: 'صرف مكافأة البطاقة', group: 'الكاشير' },
  redeemPoints: { name: 'صرف النقاط', group: 'الكاشير' },
  redeemCashback: { name: 'صرف الكاش باك', group: 'الكاشير' },
  redeemCatalog: { name: 'صرف من قائمة المكافآت', group: 'الكاشير' },
  redeemCoupon: { name: 'استخدام كوبون', group: 'الكاشير' },
  undo: { name: 'التراجع عن عمليته', group: 'الكاشير' },
  history: { name: 'رؤية سجل العميل', group: 'البيانات' },
  phone: { name: 'رؤية رقم الهاتف كاملاً', group: 'البيانات' },
  shift: { name: 'ملخص ورديته اليوم', group: 'البيانات' },
  branchStats: { name: 'أرقام الفرع (اليوم والأسبوع)', group: 'البيانات' },
  ai: { name: 'استخدام المساعد الذكي', group: 'المساعد' },
  aiActions: { name: 'تنفيذ مهام عبر المساعد', group: 'المساعد' }
};
export const STAFF_PERM_KEYS = Object.keys(STAFF_PERMS);
export const ROLE_PERMS = {
  cashier: { visit: true, register: true, redeemReward: true, redeemPoints: true, redeemCashback: true, redeemCatalog: true, redeemCoupon: true, undo: true, history: true, phone: false, shift: true, branchStats: false, ai: true, aiActions: false },
  manager: Object.fromEntries(STAFF_PERM_KEYS.map((k) => [k, true]))
};

/** A staff member's effective permissions: role defaults, then the owner's choices. */
export function staffPerms(role, custom) {
  const base = ROLE_PERMS[role] || ROLE_PERMS.cashier;
  const out = {};
  for (const k of STAFF_PERM_KEYS) out[k] = custom && typeof custom[k] === 'boolean' ? custom[k] : base[k];
  return out;
}

const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const lim = (v, d) => (v === null ? null : Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Math.max(0, Math.round(Number(v))) : d);

/** Effective entitlements = the plan, then this shop's overrides. */
export function entitlements(planKey, plans, overrides = {}) {
  const P = plans || DEFAULT_PLANS;
  const plan = P[planKey] || P.pro || DEFAULT_PLANS.pro;
  const o = overrides || {};
  const features = {}, limits = {};
  for (const k of FEATURE_KEYS) features[k] = bool((o.features || {})[k], bool(plan.features[k], true));
  for (const k of LIMIT_KEYS) limits[k] = lim((o.limits || {})[k], plan.limits[k] === undefined ? null : plan.limits[k]);
  const pa = plan.ai || {}, oa = o.ai || {};
  const caps = {};
  for (const k of AI_CAP_KEYS) caps[k] = bool((oa.caps || {})[k], bool((pa.caps || {})[k], false));
  const ai = { enabled: features.ai && bool(oa.enabled, bool(pa.enabled, false)), monthlyMessages: lim(oa.monthlyMessages, lim(pa.monthlyMessages, 0)), staffAccess: bool(oa.staffAccess, bool(pa.staffAccess, false)), caps };
  return { plan: P[planKey] ? planKey : 'pro', planName: plan.name, features, limits, ai };
}

/** Clean a plan definition coming from the admin screen. */
export function cleanPlan(p, fallback) {
  const f = fallback || DEFAULT_PLANS.pro;
  const src = p || {};
  return {
    name: typeof src.name === 'string' && src.name.trim() ? src.name.trim().slice(0, 30) : f.name,
    features: Object.fromEntries(FEATURE_KEYS.map((k) => [k, bool((src.features || {})[k], f.features[k])])),
    limits: Object.fromEntries(LIMIT_KEYS.map((k) => [k, lim((src.limits || {})[k], f.limits[k])])),
    ai: { enabled: bool((src.ai || {}).enabled, f.ai.enabled), monthlyMessages: lim((src.ai || {}).monthlyMessages, f.ai.monthlyMessages), staffAccess: bool((src.ai || {}).staffAccess, f.ai.staffAccess),
      caps: Object.fromEntries(AI_CAP_KEYS.map((k) => [k, bool(((src.ai || {}).caps || {})[k], f.ai.caps[k])])) }
  };
}
