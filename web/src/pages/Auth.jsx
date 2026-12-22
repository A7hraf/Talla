import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useSession } from '../App.jsx';
import { Field, Icon, LangSwitch, Logo, Wordmark } from '../ui.jsx';
import { Strip } from '../components/WalletPass.jsx';
import { TEMPLATES } from '../../../shared/design.js';

/** A real Talla card on a lit stage: what the shop is about to give its customers. */
export function ShowcasePass({ width = 340, tpl = 'black-leather', shop = 'مقهى الواحة', letter = 'و', member = 'مريم الحارثي', level = 'ذهبي', stamps = 7, className = '', style = {} }) {
  const st = (TEMPLATES.find((t) => t.id === tpl) || TEMPLATES[0]).style;
  return (
    <div className={'showcase-pass ' + className} style={{ width, background: st.bg, color: st.fg, ...style }} aria-hidden="true">
      <div className="row" style={{ justifyContent: 'space-between', padding: '16px 18px 12px' }}>
        <span className="row" style={{ gap: 8 }}><span className="sp-logo" style={{ background: st.accent, color: st.bg }}>{letter}</span><b style={{ fontWeight: 600 }}>{shop}</b></span>
        <span style={{ textAlign: 'left' }}><span style={{ color: st.label, fontSize: 11, display: 'block' }}>الأختام</span><b className="num">{stamps}/10</b></span>
      </div>
      <Strip style={st} card={{ stamps, stampsRequired: 10, rewards: 0 }} radius={0} />
      <div className="row" style={{ justifyContent: 'space-between', padding: '14px 18px 18px', alignItems: 'flex-end' }}>
        <span><span style={{ color: st.label, fontSize: 11, display: 'block' }}>العضو</span>{member}</span>
        <span><span style={{ color: st.label, fontSize: 11, display: 'block' }}>المستوى</span>{level}</span>
      </div>
    </div>
  );
}

function AuthFrame({ title, sub, children, footer }) {
  return (
    <div className="auth">
      <main className="auth-form">
        <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
          <Link to="/" className="row" style={{ gap: 10, textDecoration: 'none' }} aria-label="طلّة، الصفحة الرئيسية"><Logo size={38} /><Wordmark size={26} /></Link>
          <LangSwitch />
        </div>
        <div style={{ marginTop: 'auto', marginBottom: 'auto', paddingBlock: 32 }}>
          <h1>{title}</h1>
          {sub && <p className="muted" style={{ marginTop: 8, marginBottom: 26, maxWidth: 420 }}>{sub}</p>}
          {children}
        </div>
        {footer && <div className="muted" style={{ fontSize: 14 }}>{footer}</div>}
      </main>
      <aside className="auth-art" aria-hidden="true">
        <div className="auth-art-inner">
          <ShowcasePass />
          <p>بطاقة ولاء في Apple Wallet وGoogle Wallet، بتصميم محلك.</p>
        </div>
      </aside>
    </div>
  );
}

export function PasswordInput({ id, value, onChange, autoComplete = 'current-password', ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw-wrap">
      <input id={id} className="input ltr" type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} required {...rest} />
      <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} aria-pressed={show}><Icon name={show ? 'eyeOff' : 'eye'} size={18} /></button>
    </div>
  );
}

export function Login() {
  const { me, refresh } = useSession();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (me && me.user && me.user.kind === 'user') return <Navigate to="/app" replace />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api.post('/api/auth/login', f); await refresh(); nav('/app'); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title="دخول صاحب المحل" sub="أدِر بطاقات عملائك وفريقك وعروضك." footer={<>موظف كاشير؟ <Link to="/staff">ادخل شاشة الكاشير</Link> · محلك ليس على طلّة بعد؟ <Link to="/join-request">اطلب الانضمام</Link></>}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }} noValidate={false}>
        <Field label="البريد الإلكتروني" id="email"><input id="email" className="input ltr" type="email" autoComplete="username" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="كلمة المرور" id="pw"><PasswordInput id="pw" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        {err && <p className="error-text" role="alert">{err}</p>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'جارٍ الدخول…' : 'دخول'}</button>
        <p className="hint">نسيت كلمة المرور؟ تواصل مع إدارة طلّة لإصدار كلمة مؤقتة جديدة.</p>
      </form>
    </AuthFrame>
  );
}

const TYPES = [['cafe', 'مقهى'], ['restaurant', 'مطعم'], ['bakery', 'مخبز وحلويات'], ['juice', 'عصائر'], ['perfume', 'عطور وبخور'], ['salon', 'صالون'], ['florist', 'ورد وهدايا'], ['gym', 'نادي رياضي'], ['carwash', 'مغسلة سيارات'], ['other', 'نشاط آخر']];

/** Shops ask to join; the platform admin reviews the request and creates the account. */
export function JoinRequest() {
  const [f, setF] = useState({ businessName: '', businessType: 'cafe', name: '', phone: '', email: '', note: '', website: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api.post('/api/public/shop-request', f); setDone(true); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  if (done) {
    return (
      <AuthFrame title="وصلنا طلبك" sub={'سنتواصل معك على ' + f.phone + ' لتجهيز حساب ' + f.businessName + '. ستصلك بيانات الدخول من فريق طلّة.'} footer={<Link to="/">العودة للصفحة الرئيسية</Link>}>
        <span className="empty-ic" style={{ background: '#E3F3EC', color: 'var(--good)' }}><Icon name="check" size={26} /></span>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="انضم إلى طلّة" sub="أرسل بيانات محلك، ويجهّز فريق طلّة حسابك وبطاقتك الأولى ويرسل لك بيانات الدخول." footer={<>لديك حساب؟ <Link to="/login">سجّل الدخول</Link></>}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="grid-2">
          <Field label="اسم المحل" id="bn"><input id="bn" className="input" required minLength={2} maxLength={60} value={f.businessName} onChange={set('businessName')} placeholder="مقهى الواحة" /></Field>
          <Field label="نوع النشاط" id="bt"><select id="bt" className="select" value={f.businessType} onChange={set('businessType')}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        </div>
        <div className="grid-2">
          <Field label="اسمك" id="nm"><input id="nm" className="input" required minLength={2} autoComplete="name" value={f.name} onChange={set('name')} /></Field>
          <Field label="رقم الهاتف" id="ph"><input id="ph" className="input ltr" required inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="9123 4567" /></Field>
        </div>
        <Field label="البريد الإلكتروني" id="em" hint="اختياري. يصبح بريد دخولك."><input id="em" className="input ltr" type="email" autoComplete="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="ملاحظة" id="nt" hint="اختياري: عدد الفروع، ما تريده من البطاقة…"><textarea id="nt" className="textarea" maxLength={500} value={f.note} onChange={set('note')} /></Field>
        <input type="text" name="website" value={f.website} onChange={set('website')} tabIndex={-1} autoComplete="off" className="sr" aria-hidden="true" />
        {err && <p className="error-text" role="alert">{err}</p>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'جارٍ الإرسال…' : 'أرسل الطلب'}</button>
      </form>
    </AuthFrame>
  );
}

/** First sign-in with a temporary password, or any time someone wants a new one. */
export function ChangePassword({ forced, onDone, username }) {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const checks = [[f.next.length >= 8, '8 أحرف على الأقل'], [/[A-Za-z؀-ۿ]/.test(f.next) && /\d/.test(f.next), 'حروف وأرقام'], [f.next && f.next === f.again, 'التأكيد مطابق']];
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!checks.every((c) => c[0])) { setErr('كلمة المرور الجديدة لا تستوفي الشروط'); return; }
    setBusy(true);
    try { await api.post('/api/auth/change-password', { current: f.current, next: f.next }); onDone && onDone(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {forced && <p className="notice"><Icon name="shield" size={18} />تدخل بكلمة مرور مؤقتة. اختر كلمة مرور خاصة بك لا يعرفها غيرك.</p>}
      {username && <input type="text" autoComplete="username" value={username} readOnly hidden />}
      <Field label={forced ? 'كلمة المرور المؤقتة' : 'كلمة المرور الحالية'} id="cp0"><PasswordInput id="cp0" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
      <Field label="كلمة المرور الجديدة" id="cp1"><PasswordInput id="cp1" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
      <Field label="أعد كتابتها" id="cp2"><PasswordInput id="cp2" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} /></Field>
      <ul className="pw-checks" aria-live="polite">{checks.map(([ok, l]) => <li key={l} className={ok ? 'ok' : ''}><Icon name={ok ? 'check' : 'x'} size={14} />{l}</li>)}</ul>
      {err && <p className="error-text" role="alert">{err}</p>}
      <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'احفظ كلمة المرور'}</button>
    </form>
  );
}

/** Full-screen gate shown until a temporary password is replaced. */
export function ForcePasswordScreen({ who = 'user' }) {
  const { me, refresh, logout } = useSession();
  return (
    <AuthFrame title={'أهلاً ' + ((me.user.name || '').split(' ')[0] || '')} sub={who === 'staff' ? 'قبل أن تبدأ ورديتك، اختر كلمة مرورك.' : 'قبل الدخول إلى لوحة محلك، اختر كلمة مرورك.'}
      footer={<button className="btn btn-ghost btn-sm" onClick={logout}>خروج</button>}>
      <ChangePassword forced username={me.user.username || me.user.email} onDone={refresh} />
    </AuthFrame>
  );
}
