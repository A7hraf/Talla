import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { Field, Icon, MerchantBadge, Spinner, useLoad, useToast } from '../../ui.jsx';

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
              </div>
              <p className="hint">رمز المحل لدخول الكاشير: <b className="ltr">{merchant.slug}</b></p>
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
            <Integration ok={I.ai} img="chart" title="مساعد طلّة الذكي (Claude)" body="إجابات أعمق عن أسئلتك. بدونه تعمل الاقتراحات الذكية المبنية على بياناتك." keys="ANTHROPIC_API_KEY" />
          </div>
        </section>
      </div>
    </>
  );
}

function Integration({ ok, img, title, body, keys }) {
  return (
    <div className="row" style={{ alignItems: 'flex-start', padding: 16, borderRadius: 20, background: ok ? '#E7F6EF' : 'var(--teal-xl)' }}>
      <img src={'/img/' + img + '.png'} alt="" width="64" height="64" />
      <div style={{ flex: 1 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><b>{title}</b><span className={ok ? 'chip chip-good' : 'chip chip-sun'}>{ok ? 'مربوط' : 'غير مربوط'}</span></div>
        <p style={{ fontSize: 14, color: 'var(--ink-2)', marginTop: 4 }}>{body}</p>
        {!ok && <p className="hint ltr" style={{ marginTop: 6, fontSize: 12 }}>{keys}</p>}
      </div>
    </div>
  );
}
