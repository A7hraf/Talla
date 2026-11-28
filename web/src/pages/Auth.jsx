import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useSession } from '../App.jsx';
import { Field, Logo, Wordmark } from '../ui.jsx';

function AuthFrame({ title, sub, children, footer }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 20, padding: 20 }} className="auth-grid">
      <div className="tile" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '40px clamp(24px, 6vw, 80px)' }}>
        <Link to="/" className="row" style={{ gap: 10, textDecoration: 'none', marginBottom: 32 }}><Logo size={44} /><Wordmark size={30} /></Link>
        <h1>{title}</h1>
        <p className="muted" style={{ marginTop: 8, marginBottom: 26 }}>{sub}</p>
        {children}
        <div style={{ marginTop: 22 }} className="muted">{footer}</div>
      </div>
      <div className="tile tile-mint auth-art" style={{ minHeight: 520 }}>
        <img className="tile-3d" src="/img/mascot.png" alt="" style={{ right: '22%', top: '14%', width: '42%', transform: 'rotate(10deg)' }} />
        <img className="tile-3d" src="/img/cards.png" alt="" style={{ right: '12%', bottom: '10%', width: '38%' }} />
        <img className="tile-3d" src="/img/cup.png" alt="" style={{ left: '10%', bottom: '18%', width: '28%' }} />
      </div>
      <style>{'@media (max-width: 860px) { .auth-grid { grid-template-columns: 1fr !important } .auth-art { display: none } }'}</style>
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
    <AuthFrame title="أهلاً من جديد" sub="سجّل دخولك لإدارة بطاقات عملائك." footer={<>ليس لديك حساب؟ <Link to="/signup">أنشئ حساب محلك</Link> · <Link to="/staff">دخول الكاشير</Link></>}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="البريد الإلكتروني" id="email"><input id="email" className="input ltr" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="كلمة المرور" id="pw"><input id="pw" className="input ltr" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        {err && <p className="error-text" role="alert">{err}</p>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'جارٍ الدخول…' : 'دخول'}</button>
      </form>
    </AuthFrame>
  );
}

const TYPES = [['cafe', 'مقهى'], ['restaurant', 'مطعم'], ['bakery', 'حلويات ومخابز'], ['juice', 'عصائر'], ['perfume', 'عطور وبخور'], ['salon', 'صالون'], ['florist', 'ورد وهدايا'], ['gym', 'نادي رياضي'], ['carwash', 'غسيل سيارات'], ['other', 'نشاط آخر']];

export function Signup() {
  const { refresh } = useSession();
  const nav = useNavigate();
  const [f, setF] = useState({ businessName: '', businessType: 'cafe', name: '', email: '', password: '', phone: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api.post('/api/auth/signup', f); await refresh(); nav('/app/card'); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title="أنشئ برنامج ولائك" sub="دقيقتان، وتصبح بطاقتك جاهزة لعملائك." footer={<>لديك حساب؟ <Link to="/login">سجّل الدخول</Link></>}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="grid-2">
          <Field label="اسم المحل" id="bn"><input id="bn" className="input" required minLength={2} value={f.businessName} onChange={set('businessName')} placeholder="مثال: مقهى الواحة" /></Field>
          <Field label="نوع النشاط" id="bt"><select id="bt" className="select" value={f.businessType} onChange={set('businessType')}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        </div>
        <div className="grid-2">
          <Field label="اسمك" id="nm"><input id="nm" className="input" required minLength={2} autoComplete="name" value={f.name} onChange={set('name')} /></Field>
          <Field label="هاتف المحل" id="ph" hint="اختياري"><input id="ph" className="input ltr" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="9123 4567" /></Field>
        </div>
        <Field label="البريد الإلكتروني" id="em"><input id="em" className="input ltr" type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label="كلمة المرور" id="pw" hint="8 أحرف على الأقل"><input id="pw" className="input ltr" type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={set('password')} /></Field>
        {err && <p className="error-text" role="alert">{err}</p>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'جارٍ الإنشاء…' : 'أنشئ الحساب'}</button>
      </form>
    </AuthFrame>
  );
}
