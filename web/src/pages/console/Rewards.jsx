import { useState } from 'react';
import { api } from '../../api.js';
import { ErrorBox, Field, Icon, Modal, Spinner, Switch, useLoad, useToast } from '../../ui.jsx';
import { date, n } from '../../fmt.js';

export const ICONS = ['cup', 'burger', 'juice', 'cake', 'perfume', 'flower', 'dumbbell', 'car', 'gift', 'heart', 'star', 'mascot'];
export const AUDIENCES = [
  ['all', 'كل العملاء'], ['churn', 'على وشك الانقطاع (ذكي)'], ['at_risk', 'لم يزوروا 30 يوماً'], ['loyal', 'الأوفياء'], ['big', 'الأعلى صرفاً (10%)'],
  ['birthday', 'عيد ميلادهم خلال أسبوعين'], ['new', 'الجدد'], ['inactive_new', 'انضموا ولم يزوروا'], ['premium', 'بريميوم وVIP']
];
const KIND = { percent: 'نسبة خصم', amount: 'مبلغ خصم', item: 'منتج مجاني' };

export default function Rewards() {
  const rw = useLoad(() => api.get('/api/console/rewards'), []);
  const cp = useLoad(() => api.get('/api/console/coupons'), []);
  const [edit, setEdit] = useState(null);
  const [issue, setIssue] = useState(false);
  if (rw.error) return <ErrorBox text={rw.error} />;
  if (!rw.data || !cp.data) return <Spinner />;
  const stat = (name) => (rw.data.stats.find((s) => s.name === name) || {}).n || 0;
  return (
    <>
      <div className="page-head">
        <div><h1>المكافآت والكوبونات</h1><p className="muted">قائمة يستبدل منها العميل نقاطه، وكوبونات ترسلها لفئة من عملائك.</p></div>
        <div className="row"><button className="btn btn-soft" onClick={() => setIssue(true)}><Icon name="gift" size={18} />أرسل كوبون</button><button className="btn btn-primary" onClick={() => setEdit({ name: '', points: 100, icon: 'gift', description: '', active: true })}><Icon name="plus" size={18} />مكافأة جديدة</button></div>
      </div>
      <div className="bento">
        <section className="tile span-12">
          <h2 style={{ marginBottom: 4 }}>قائمة المكافآت</h2>
          <p className="muted" style={{ marginBottom: 14 }}>تظهر في بطاقة العميل مع النقاط الباقية لكل منها، ويستبدلها الكاشير بضغطة.</p>
          {rw.data.rewards.length === 0 && <div className="empty"><img src="/stamps/gift.png" alt="" width="90" /><p>أضف أول مكافأة: مثلاً «كرك مجاني» بـ 60 نقطة.</p></div>}
          <div className="reward-grid">
            {rw.data.rewards.map((r) => (
              <button key={r.id} className={'reward-card' + (r.active ? '' : ' off')} onClick={() => setEdit(r)}>
                <img src={'/stamps/' + r.icon + '.png'} alt="" />
                <b>{r.name}</b>
                {r.description && <span className="hint">{r.description}</span>}
                <span className="chip chip-sun num">{n(r.points)} نقطة</span>
                <span className="hint num">{r.active ? stat(r.name) + ' استبدال في 30 يوماً' : 'متوقفة'}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="tile span-12">
          <h2 style={{ marginBottom: 12 }}>الكوبونات المرسلة</h2>
          {cp.data.batches.length === 0 ? <p className="muted">لم ترسل كوبونات بعد. جرّب «خصم 20%» لمن هم على وشك الانقطاع.</p> : (
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>الكوبون</th><th>لمن</th><th>أُرسل</th><th>استُخدم</th><th>الاستخدام</th><th>ينتهي</th></tr></thead>
              <tbody>{cp.data.batches.map((b) => (
                <tr key={b.batch}>
                  <td><b style={{ fontWeight: 600 }}>{b.title}</b><div className="hint">{KIND[b.kind]}{b.kind !== 'item' ? ' · ' + (b.kind === 'percent' ? b.value + '%' : b.value.toFixed(3) + ' ر.ع') : ''}</div></td>
                  <td className="hint">{b.source.startsWith('segment:') ? (AUDIENCES.find((a) => a[0] === b.source.slice(8)) || [0, b.source.slice(8)])[1] : 'عميل محدد'}</td>
                  <td className="num">{n(b.issued)}</td><td className="num">{n(b.used)}</td>
                  <td style={{ minWidth: 120 }}><div className="dist-bar"><span style={{ width: (b.issued ? (b.used / b.issued) * 100 : 0) + '%', background: 'var(--teal)' }} /></div><span className="hint num">{b.issued ? Math.round((b.used / b.issued) * 100) : 0}%</span></td>
                  <td className="hint num">{b.expires_at ? date(b.expires_at) : 'بدون'}</td>
                </tr>))}
              </tbody>
            </table></div>
          )}
        </section>
      </div>
      {edit && <RewardModal reward={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); rw.reload(); }} />}
      {issue && <CouponModal onClose={() => setIssue(false)} onDone={() => { setIssue(false); cp.reload(); }} />}
    </>
  );
}

function RewardModal({ reward, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: reward.name, points: reward.points, icon: reward.icon, description: reward.description || '', active: reward.active });
  const save = async (e) => {
    e.preventDefault();
    try { if (reward.id) await api.put('/api/console/rewards/' + reward.id, f); else await api.post('/api/console/rewards', f); toast('حُفظت المكافأة'); onDone(); } catch (x) { toast(x.message, 'err'); }
  };
  const del = async () => { if (!window.confirm('حذف «' + reward.name + '» من القائمة؟')) return; try { await api.del('/api/console/rewards/' + reward.id); onDone(); } catch (x) { toast(x.message, 'err'); } };
  return (
    <Modal title={reward.id ? 'تعديل المكافأة' : 'مكافأة جديدة'} onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="grid-2">
          <Field label="الاسم" id="rn"><input id="rn" className="input" required minLength={2} maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="كرك مجاني" /></Field>
          <Field label="النقاط المطلوبة" id="rpts"><input id="rpts" className="input ltr num" type="number" min="1" required value={f.points} onChange={(e) => setF({ ...f, points: e.target.value })} /></Field>
        </div>
        <Field label="وصف قصير (اختياري)" id="rd"><input id="rd" className="input" maxLength={120} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div><span className="label">الأيقونة</span><div className="icon-grid" style={{ marginTop: 6 }}>{ICONS.map((ic) => <button type="button" key={ic} className="icon-pick" aria-pressed={f.icon === ic} onClick={() => setF({ ...f, icon: ic })}><img src={'/stamps/' + ic + '.png'} alt={ic} /></button>)}</div></div>
        <div className="row" style={{ justifyContent: 'space-between' }}><span>متاحة للاستبدال</span><Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="متاحة" /></div>
        <div className="row"><button className="btn btn-primary">احفظ</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button>{reward.id && <button type="button" className="btn btn-ghost" style={{ marginInlineStart: 'auto', color: 'var(--bad)' }} onClick={del}>حذف</button>}</div>
      </form>
    </Modal>
  );
}

export function CouponModal({ onClose, onDone, customer }) {
  const toast = useToast();
  const [f, setF] = useState({ title: 'خصم 20% على زيارتك القادمة', kind: 'percent', value: 20, minBill: 0, days: 14, audience: 'churn' });
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const r = customer ? await api.post('/api/console/customers/' + customer.id + '/coupon', f) : await api.post('/api/console/coupons', f);
      toast('أُرسل الكوبون إلى ' + r.issued + (r.issued === 1 ? ' عميل' : ' عملاء') + '. يظهر في بطاقاتهم الآن'); onDone();
    } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Modal title={customer ? 'كوبون لـ ' + customer.name : 'أرسل كوبون'} onClose={onClose}>
      <form onSubmit={send} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="عنوان الكوبون" id="ct"><input id="ct" className="input" required minLength={2} maxLength={50} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="grid-3">
          <Field label="النوع" id="ck"><select id="ck" className="select" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          {f.kind !== 'item' && <Field label={f.kind === 'percent' ? 'النسبة %' : 'المبلغ (ر.ع)'} id="cv"><input id="cv" className="input ltr num" type="number" step={f.kind === 'percent' ? 1 : 0.1} min="0" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>}
          <Field label="صالح لمدة (أيام)" id="cd"><input id="cd" className="input ltr num" type="number" min="0" max="365" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} /></Field>
        </div>
        <Field label="الحد الأدنى للفاتورة (ر.ع)" id="cm" hint="0 بدون حد"><input id="cm" className="input ltr num" type="number" step="0.5" min="0" value={f.minBill} onChange={(e) => setF({ ...f, minBill: e.target.value })} /></Field>
        {!customer && <Field label="لمن؟" id="ca"><select id="ca" className="select" value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}>{AUDIENCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>}
        <p className="hint">يظهر الكوبون في بطاقة العميل، ويستخدمه الكاشير مرة واحدة.</p>
        <div className="row"><button className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الإرسال…' : 'أرسل'}</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}
