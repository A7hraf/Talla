import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { Field, Icon, LangSwitch, MerchantBadge, Spinner, Switch, useLoad, useToast } from '../../ui.jsx';
import { ChangePassword } from '../Auth.jsx';
import { LANG, LOCALE } from '../../i18n.js';

const COLORS = ['#FF6B5B', '#0E7C7B', '#FFB627', '#7B5BD6', '#E84393', '#2E6FB8', '#2BA84A', '#8A5A2B'];

export default function Settings() {
  const toast = useToast();
  const { merchant, reloadBase } = useConsole();
  const integ = useLoad(() => api.get('/api/console/integrations'), []);
  const [f, setF] = useState(null);
  useEffect(() => { if (merchant) setF({ name: merchant.name, logoLetter: merchant.logo_letter, logoColor: merchant.logo_color, phone: merchant.phone || '' }); }, [merchant]);
  if (!f || !merchant) return <Spinner />;
  const joinUrl = window.location.origin + '/j/' + merchant.slug;
  const save = async (e) => {
    e.preventDefault();
    try { await api.put('/api/console/merchant', f); toast('حُفظت بيانات المحل'); reloadBase(); } catch (x) { toast(x.message, 'err'); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(joinUrl); toast('نُسخ رابط الانضمام'); } catch { toast(joinUrl); } };
  const I = integ.data || {};
  return (
    <>
      <div className="page-head"><div><h1>الإعدادات</h1><p className="muted">بيانات المحل، رابط الانضمام، والربط مع المحافظ وواتساب.</p></div></div>
      <div className="bento">
        <section className="tile tile-mint span-6" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2>رابط الانضمام</h2>
          <p style={{ color: 'var(--ink-2)' }}>اطبع رمز QR على الكاونتر أو أرسل الرابط في واتساب. العميل يكتب اسمه ورقمه ويحصل على بطاقته فوراً.</p>
          <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <img src={'/api/public/join-qr/' + merchant.slug + '.svg'} alt="رمز QR لرابط الانضمام" width="170" height="170" style={{ background: '#fff', borderRadius: 18, padding: 10 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minWidth: 200 }}>
              <code className="ltr" style={{ background: '#fff', borderRadius: 12, padding: '10px 12px', wordBreak: 'break-all' }}>{joinUrl}</code>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={copy}><Icon name="copy" size={16} />انسخ الرابط</button>
                <a className="btn btn-soft btn-sm" href={'/j/' + merchant.slug} target="_blank" rel="noopener">افتح الصفحة</a>
                <a className="btn btn-soft btn-sm" href={'/api/public/join-qr/' + merchant.slug + '.svg'} download={'talla-' + merchant.slug + '-qr.svg'}><Icon name="download" size={16} />حمّل QR</a>
                <a className="btn btn-sun btn-sm" href="/app/poster"><Icon name="download" size={16} />اطبع ملصق الكاونتر</a>
              </div>
              <p className="hint">يدخل الموظفون شاشة الكاشير بأسماء المستخدمين التي تنشئها لهم في صفحة الفريق.</p>
            </div>
          </div>
        </section>
        <form className="tile span-6" onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2>بيانات المحل</h2>
          <div className="grid-2">
            <Field label="اسم المحل" id="mn"><input id="mn" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="الهاتف" id="mp"><input id="mp" className="input ltr num" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          </div>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <Field label="حرف الشعار" id="ml"><input id="ml" className="input" style={{ width: 90 }} maxLength={2} value={f.logoLetter} onChange={(e) => setF({ ...f, logoLetter: e.target.value })} /></Field>
            <div className="field"><span className="label">لون الشعار</span><div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{COLORS.map((c) => <button type="button" key={c} aria-label={'لون ' + c} aria-pressed={f.logoColor === c} onClick={() => setF({ ...f, logoColor: c })} style={{ width: 34, height: 34, borderRadius: 10, background: c, border: f.logoColor === c ? '3px solid var(--ink)' : '2px solid #fff' }} />)}</div></div>
            <MerchantBadge letter={f.logoLetter} color={f.logoColor} size={52} radius="16px" />
          </div>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>احفظ</button>
        </form>
        <section className="tile span-12">
          <h2 style={{ marginBottom: 4 }}>الربط</h2>
          <p className="muted" style={{ marginBottom: 16 }}>كل ربط يعمل تلقائياً بمجرد إضافة مفاتيحه في إعدادات الخادم. حتى ذلك الحين تعمل البطاقة كصفحة ويب مع رمز QR.</p>
          <div className="grid-2">
            <Integration ok={I.apple} img="cards" title="Apple Wallet" body="يتطلب حساب Apple Developer وشهادة Pass Type ID. يضيف البطاقة لمحفظة الآيفون مع تنبيه قرب الفرع." keys="APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, APPLE_PASS_CERT_PEM, APPLE_PASS_KEY_PEM, APPLE_WWDR_PEM" />
            <Integration ok={I.google} img="cards" title="Google Wallet" body="يتطلب حساب Google Wallet Issuer وحساب خدمة. يضيف البطاقة لهواتف أندرويد." keys="GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SA_JSON" />
            <Integration ok={I.whatsapp} img="megaphone" title="واتساب للأعمال" body="يرسل رسائل العروض تلقائياً. بدونه نجهّز روابط wa.me لإرسالها بضغطة." keys="WHATSAPP_TOKEN, WHATSAPP_PHONE_ID" />
            <Integration ok={I.ai} img="chart" title="مساعد طلّة الذكي" body="مساعد بنموذج مفتوح المصدر يقرأ بيانات محلك فقط، ويعمل حسب باقتك وصلاحيات كل موظف. افتحه من زر «المساعد» أو Ctrl+J." keys="يفعّله مدير المنصة لباقتك" />
          </div>
        </section>
        <section className="tile span-6">
          <div className="row" style={{ gap: 10, marginBottom: 14 }}><span className="stat-ic"><Icon name="lock" size={18} /></span><div><h2>كلمة المرور</h2><p className="hint">تغييرها يُخرج حسابك من كل الأجهزة الأخرى.</p></div></div>
          <ChangePassword onDone={() => toast('غُيّرت كلمة المرور')} />
        </section>
        <Language merchant={merchant} reloadBase={reloadBase} />
        <Developers />
      </div>
    </>
  );
}

function Language({ merchant, reloadBase }) {
  const toast = useToast();
  const [lang, setL] = useState(merchant.lang || 'ar');
  const [defaults, setDefaults] = useState(true);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api.put('/api/console/merchant/lang', { lang, translateDefaults: lang === 'en' && defaults });
      toast(r.changed ? 'حُفظت لغة المحل، وتُرجمت النصوص الافتراضية للبطاقة' : 'حُفظت لغة المحل');
      reloadBase();
    } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <section className="tile span-6" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="row" style={{ gap: 10 }}><span className="stat-ic"><Icon name="globe" size={18} /></span><div><h2>اللغة</h2><p className="hint">لغة الشاشات لك أنت على هذا الجهاز، ولغة المحل لعملائك.</p></div></div>
      <div className="row" style={{ justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div><b style={{ fontWeight: 600 }}>لغة الشاشات</b><p className="hint">{LANG === 'en' ? 'English' : /* no-i18n */ 'العربية'}</p></div>
        <LangSwitch />
      </div>
      <Field label="لغة المحل" id="slang" hint="صفحة البطاقة وصفحة الانضمام وبطاقة المحفظة تظهر بها للعميل، ويستطيع العميل التبديل.">
        <select id="slang" className="select" value={lang} onChange={(e) => setL(e.target.value)}>
          <option value="ar">{/* no-i18n */ 'العربية'}</option>
          <option value="en">English</option>
        </select>
      </Field>
      {lang === 'en' && merchant.lang !== 'en' && (
        <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
          <Switch checked={defaults} onChange={setDefaults} label="ترجم النصوص الافتراضية" />
          <p className="hint" style={{ margin: 0 }}>ترجم النصوص الافتراضية (أسماء المستويات وعناوين البطاقة) إلى الإنجليزية. ما كتبته بنفسك يبقى كما هو.</p>
        </div>
      )}
      <div><button className="btn btn-primary" disabled={busy || lang === (merchant.lang || 'ar')} onClick={save}>احفظ لغة المحل</button></div>
    </section>
  );
}

function Developers() {
  const toast = useToast();
  const keys = useLoad(() => api.get('/api/console/api-keys'), []);
  const hooks = useLoad(() => api.get('/api/console/webhooks'), []);
  const [fresh, setFresh] = useState(null);
  const [url, setUrl] = useState('');
  const [secret, setSecret] = useState(null);
  const base = window.location.origin + '/api/v1';
  if (!keys.data || !hooks.data) return null;
  const newKey = async () => {
    const name = window.prompt('اسم المفتاح (مثلاً: نقطة البيع - القرم)', 'نقطة البيع'); if (!name) return;
    try { const r = await api.post('/api/console/api-keys', { name }); setFresh(r.key.key); keys.reload(); } catch (x) { toast(x.message, 'err'); }
  };
  const revoke = async (k) => { if (!window.confirm('إيقاف المفتاح «' + k.name + '»؟ أي نظام يستخدمه سيتوقف.')) return; await api.del('/api/console/api-keys/' + k.id); keys.reload(); };
  const addHook = async (e) => {
    e.preventDefault();
    try { const r = await api.post('/api/console/webhooks', { url, events: keys.data.events }); setSecret(r.secret); setUrl(''); hooks.reload(); } catch (x) { toast(x.message.includes('https') ? 'الرابط يجب أن يبدأ بـ https://' : x.message, 'err'); }
  };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('نُسخ'); } catch { toast(t); } };
  return (
    <section className="tile span-12" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div><h2>الربط مع نظام نقاط البيع (POS)</h2><p className="muted">اجعل نظام الكاشير عندك يسجّل الزيارات والنقاط تلقائياً مع كل فاتورة، بدون مسح البطاقة يدوياً.</p></div>
      <div className="grid-2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>مفاتيح API</b><button className="btn btn-soft btn-sm" onClick={newKey}><Icon name="plus" size={16} />مفتاح جديد</button></div>
          {fresh && <div className="key-once"><p><b>انسخ المفتاح الآن</b>، لن يظهر مرة أخرى:</p><code className="ltr">{fresh}</code><button className="btn btn-primary btn-sm" onClick={() => copy(fresh)}><Icon name="copy" size={16} />انسخ</button></div>}
          {keys.data.keys.length === 0 && <p className="hint">لا توجد مفاتيح.</p>}
          {keys.data.keys.map((k) => <div key={k.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #EDF2F1' }}><span><b style={{ fontWeight: 600 }}>{k.name}</b> <span className="hint ltr">{k.prefix}…</span><span className="hint" style={{ display: 'block' }}>{k.last_used_at ? 'آخر استخدام ' + new Date(k.last_used_at).toLocaleString(LOCALE) : 'لم يُستخدم بعد'}</span></span><button className="btn btn-ghost btn-sm" onClick={() => revoke(k)}>إيقاف</button></div>)}
          <b style={{ marginTop: 8 }}>Webhooks</b>
          <p className="hint">نرسل لنظامك إشعاراً عند: انضمام عضو، تسجيل زيارة، صرف مكافأة. موقّع بـ HMAC-SHA256 في الترويسة X-Talla-Signature.</p>
          <form className="row" onSubmit={addHook}><input className="input ltr" placeholder="https://your-pos.com/talla" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="رابط webhook" /><button className="btn btn-soft btn-sm" disabled={!url}>أضف</button></form>
          {secret && <div className="key-once"><p>سرّ التوقيع (يظهر مرة واحدة):</p><code className="ltr">{secret}</code><button className="btn btn-primary btn-sm" onClick={() => copy(secret)}><Icon name="copy" size={16} />انسخ</button></div>}
          {hooks.data.webhooks.map((h) => <div key={h.id} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #EDF2F1' }}><span className="ltr" style={{ fontSize: 13, wordBreak: 'break-all' }}>{h.url}<span className="hint" style={{ display: 'block' }}>{h.last_status != null ? 'آخر رد: ' + (h.last_status || 'فشل الاتصال') : 'لم يُرسل بعد'}</span></span><span className="row"><button className="btn btn-ghost btn-sm" onClick={async () => { await api.post('/api/console/webhooks/test'); toast('أُرسل إشعار تجريبي'); setTimeout(hooks.reload, 2500); }}>تجربة</button><button className="btn btn-ghost btn-sm" onClick={async () => { await api.del('/api/console/webhooks/' + h.id); hooks.reload(); }}>حذف</button></span></div>)}
        </div>
        <div className="api-doc ltr">
          <div className="hint" style={{ direction: 'rtl', textAlign: 'right', marginBottom: 6 }}>مثال: تسجيل زيارة من نظام الكاشير</div>
          <pre>{`POST ${base}/visits
Authorization: Bearer tk_live_…
Content-Type: application/json

{ "customer": "A4471K",   // card code or phone
  "amountOmr": 4.750,
  "branchId": "…",        // optional
  "reference": "INV-1001" }`}</pre>
          <pre>{`GET  ${base}/customers/lookup?q=91234567
POST ${base}/customers   { "name", "phone" }
POST ${base}/rewards/redeem { "customer" }
GET  ${base}/me          // shop + branch ids`}</pre>
        </div>
      </div>
    </section>
  );
}

function Integration({ ok, img, title, body, keys }) {
  return (
    <div className="row" style={{ alignItems: 'flex-start', padding: 16, borderRadius: 14, border: '1px solid var(--line)', background: ok ? '#F3FAF7' : '#fff' }}>
      <span className="stat-ic" aria-hidden="true"><Icon name={{ cards: 'card', megaphone: 'mega', chart: 'chart', gift: 'gift' }[img] || 'card'} size={19} /></span>
      <div style={{ flex: 1 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><b>{title}</b><span className={ok ? 'chip chip-good' : 'chip chip-sun'}>{ok ? 'مربوط' : 'غير مربوط'}</span></div>
        <p style={{ fontSize: 14, color: 'var(--ink-2)', marginTop: 4 }}>{body}</p>
        {!ok && <p className="hint ltr" style={{ marginTop: 6, fontSize: 12 }}>{keys}</p>}
      </div>
    </div>
  );
}
