import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { ErrorBox, LangSwitch, Field, Icon, Logo, MerchantBadge, Spinner, useLoad } from '../../ui.jsx';
import { Strip } from '../../components/WalletPass.jsx';

export default function Join() {
  const { slug } = useParams();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const ref = (params.get('ref') || '').slice(0, 12);
  const d = useLoad(() => api.get('/api/public/merchant/' + slug), [slug]);
  const [f, setF] = useState({ name: '', phone: '', birthday: '', whatsappOptIn: true });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (d.error) return <div className="public"><div className="wrap"><ErrorBox text={d.error} /></div></div>;
  if (!d.data) return <Spinner />;
  const { merchant, program, style } = d.data;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await api.post('/api/public/join/' + slug, { ...f, birthday: f.birthday || null, ref: ref || null }); nav('/c/' + r.cardToken, { replace: true }); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="public">
      <div className="wrap">
        <div className="tile tile-mint" style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 0 }}>
          <div className="row">{merchant.logoUrl ? <img src={merchant.logoUrl} alt="" style={{ height: 48, maxWidth: 140, objectFit: 'contain' }} /> : <MerchantBadge letter={merchant.logoLetter} color={merchant.logoColor} size={48} radius="14px" />}<div><h2>{merchant.name}</h2><p className="muted">بطاقة الولاء</p></div></div>
          <h1 style={{ fontSize: 34 }}>انضم واحصل على {program.rewardText}</h1>
          <p style={{ color: 'var(--ink-2)' }}>كل زيارة تقرّبك. بعد {program.stampsRequired} زيارات تحصل على {program.rewardText}، ونقاط على كل فاتورة{program.welcomeStamps ? '، وأول ختم هدية الآن' : ''}.</p>
          <div style={{ width: 'calc(100% + 52px)', margin: '6px -26px 0' }}><Strip style={style} card={{ stamps: program.stampsRequired, stampsRequired: program.stampsRequired, rewards: 1, stripIndex: 10 }} radius={0} /></div>
        </div>
        {ref && program.referralStamps > 0 && (
          <div className="tile tile-blush row" style={{ gap: 12, padding: '16px 18px' }} role="note"><Icon name="gift" /><span>صديقك دعاك! تحصل على <b>{program.referralStamps + (program.welcomeStamps || 0)} {program.referralStamps + (program.welcomeStamps || 0) === 1 ? 'ختم' : 'أختام'}</b> هدية عند الانضمام.</span></div>
        )}
        <form className="tile" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="اسمك" id="jn"><input id="jn" className="input" required minLength={2} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="رقم الهاتف" id="jp" hint="نستخدمه لتعرّف الكاشير عليك ولإرسال عروض المحل"><input id="jp" className="input ltr num" inputMode="tel" autoComplete="tel" required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="9123 4567" /></Field>
          <Field label="تاريخ ميلادك" id="jb" hint={program.birthdayStamps > 0 ? 'اختياري. تحصل على ' + program.birthdayStamps + ' أختام هدية في أسبوع ميلادك' : 'اختياري'}><input id="jb" className="input ltr" type="date" value={f.birthday} onChange={(e) => setF({ ...f, birthday: e.target.value })} /></Field>
          <label className="row" style={{ gap: 10 }}><input type="checkbox" checked={f.whatsappOptIn} onChange={(e) => setF({ ...f, whatsappOptIn: e.target.checked })} style={{ width: 20, height: 20, accentColor: '#0E7C7B' }} /><span>أرسلوا لي العروض على واتساب</span></label>
          {err && <p className="error-text" role="alert">{err}</p>}
          <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'جارٍ إنشاء بطاقتك…' : 'احصل على بطاقتي'}</button>
        </form>
        <div className="row hint" style={{ justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}><span className="row" style={{ gap: 8 }}><Logo size={22} />مدعوم من طلّة</span><LangSwitch /></div>
      </div>
    </div>
  );
}
