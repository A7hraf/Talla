import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { ErrorBox, Field, Icon, Modal, Spinner, Switch, useLoad, useToast } from '../../ui.jsx';
import { date, n, omr } from '../../fmt.js';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const AUD = { all: 'كل الأعضاء', premium: 'بريميوم وVIP', at_risk: 'معرّضون للانقطاع', new: 'الأعضاء الجدد' };
const KIND = { multiplier: 'نقاط مضاعفة', bonus_stamp: 'ختم إضافي', message: 'رسالة فقط' };
const STATUS = { active: ['نشط', 'chip chip-good'], paused: ['متوقف مؤقتاً', 'chip chip-sun'], ended: ['انتهى', 'chip'] };

export default function Offers() {
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const list = useLoad(() => api.get('/api/console/campaigns'), []);
  const [tab, setTab] = useState('active');
  const [form, setForm] = useState(null);
  const [sendRes, setSendRes] = useState(null);
  useEffect(() => {
    if (sp.get('new')) {
      const preset = sp.get('preset');
      if (preset === 'win_back') setForm({ name: 'اشتقنا لك', kind: 'bonus_stamp', bonusStamps: 1, audience: 'at_risk', sendWhatsapp: true, message: 'هلا {الاسم}! اشتقنا لك في {المحل}. زيارتك القادمة عليها ختم إضافي.' });
      else if (preset === 'quiet') setForm({ name: 'نقاط مضاعفة في الوقت الهادئ', kind: 'multiplier', multiplier: 2, weekdays: [Number(sp.get('wd'))], startHour: Number(sp.get('sh')), endHour: Number(sp.get('eh')), message: 'نقاطك مضاعفة في {المحل} هذا الوقت. نتشرف بطلّتك!' });
      else setForm({});
      setSp(new URLSearchParams(), { replace: true });
    }
  }, [sp, setSp]);
  const status = async (c, s) => {
    try { await api.post('/api/console/campaigns/' + c.id + '/status', { status: s }); toast(s === 'active' ? 'استُؤنف «' + c.name + '»' : s === 'paused' ? 'أُوقف «' + c.name + '» مؤقتاً' : 'انتهى «' + c.name + '»'); list.reload(); } catch (x) { toast(x.message, 'err'); }
  };
  const send = async (c) => {
    try { const r = await api.post('/api/console/campaigns/' + c.id + '/send'); setSendRes({ c, r }); list.reload(); } catch (x) { toast(x.message, 'err'); }
  };
  if (list.error) return <ErrorBox text={list.error} onRetry={list.reload} />;
  const all = list.data ? list.data.campaigns : [];
  const rows = all.filter((c) => c.status === tab);
  return (
    <>
      <div className="page-head">
        <div><h1>العروض</h1><p className="muted">العروض تُطبَّق تلقائياً على الزيارة عند الكاشير، وتُقاس بمن رجع وكم صرف.</p></div>
        <button className="btn btn-primary" onClick={() => setForm({})}><Icon name="plus" size={18} />عرض جديد</button>
      </div>
      <div className="seg" role="tablist" aria-label="حالة العروض">
        {['active', 'paused', 'ended'].map((s) => <button key={s} role="tab" aria-selected={tab === s} aria-pressed={tab === s} onClick={() => setTab(s)}>{STATUS[s][0]} <span className="num">({all.filter((c) => c.status === s).length})</span></button>)}
      </div>
      {!list.data ? <Spinner /> : rows.length === 0 ? (
        <div className="tile empty"><span className="empty-ic" aria-hidden="true"><Icon name="mega" size={24} /></span><h3>لا توجد عروض {STATUS[tab][0] === 'نشط' ? 'نشطة' : 'هنا'}</h3><p className="muted">جرّب «نقاط مضاعفة» في أهدأ وقت عندك، أو «اشتقنا لك» للعملاء المنقطعين.</p><button className="btn btn-primary btn-sm" onClick={() => setForm({})}>أنشئ عرضاً</button></div>
      ) : (
        <div className="bento">
          {rows.map((c, i) => (
            <article key={c.id} className={'tile span-4 ' + ['tile-blush', 'tile-butter', 'tile-mint'][i % 3]} style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 300 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><span className={STATUS[c.status][1]}>{STATUS[c.status][0]}</span><span className="hint">{KIND[c.kind]}</span></div>
              <h2>{c.name}</h2>
              <p style={{ color: 'var(--ink-2)', fontSize: 14 }}>{describe(c)}</p>
              <div className="row num" style={{ gap: 22, marginTop: 4 }}>
                <div><div className="display" style={{ fontWeight: 800, fontSize: 30 }}>{n(c.customers)}</div><div className="hint">استفادوا</div></div>
                <div><div className="display" style={{ fontWeight: 800, fontSize: 30 }}>{n(c.uses)}</div><div className="hint">زيارة</div></div>
                <div><div className="display" style={{ fontWeight: 800, fontSize: 22, marginTop: 6 }}>{omr(c.sales)}</div><div className="hint">مبيعات</div></div>
              </div>
              <div className="row" style={{ marginTop: 'auto', flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
                {c.status === 'active' && <button className="btn btn-soft btn-sm" onClick={() => status(c, 'paused')}>إيقاف مؤقت</button>}
                {c.status === 'paused' && <button className="btn btn-soft btn-sm" onClick={() => status(c, 'active')}>استئناف</button>}
                {c.status !== 'ended' && <button className="btn btn-ghost btn-sm" onClick={() => { if (window.confirm('إنهاء «' + c.name + '»؟ لن يُطبَّق بعد الآن.')) status(c, 'ended'); }}>إنهاء</button>}
                {c.message && c.status !== 'ended' && <button className="btn btn-sun btn-sm" onClick={() => send(c)}><Icon name="wa" size={16} />أرسل واتساب</button>}
              </div>
              {c.messages > 0 && <span className="hint num">أُرسلت {n(c.messages)} رسالة</span>}
            </article>
          ))}
        </div>
      )}
      {form && <OfferForm initial={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); setTab('active'); list.reload(); }} />}
      {sendRes && <SendResult {...sendRes} onClose={() => setSendRes(null)} />}
    </>
  );
}

function describe(c) {
  const bits = [];
  if (c.kind === 'multiplier') bits.push('×' + c.multiplier + ' نقاط');
  if (c.kind === 'bonus_stamp') bits.push('+' + c.bonus_stamps + ' ختم في الزيارة');
  bits.push(AUD[c.audience]);
  if (c.weekdays && c.weekdays.length) bits.push(c.weekdays.map((d) => DAYS[d]).join('، '));
  if (c.start_hour != null) bits.push('من ' + c.start_hour + ':00 إلى ' + c.end_hour + ':00');
  if (c.ends_at) bits.push('حتى ' + date(c.ends_at));
  return bits.join('، ');
}

function OfferForm({ initial, onClose, onSaved }) {
  const toast = useToast();
  const { merchant } = useConsole();
  const [f, setF] = useState({ name: '', kind: 'multiplier', multiplier: 2, bonusStamps: 1, audience: 'all', weekdays: [], startHour: null, endHour: null, endsAt: '', message: '', sendWallet: true, sendWhatsapp: false, ...initial });
  const [tried, setTried] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const preview = (f.message || '').replaceAll('{الاسم}', 'أحمد').replaceAll('{المحل}', merchant ? merchant.name : '').replaceAll('{النقاط}', '230');
  const save = async (e) => {
    e.preventDefault(); setTried(true);
    if (f.name.trim().length < 2) return;
    try {
      await api.post('/api/console/campaigns', { ...f, multiplier: Number(f.multiplier), bonusStamps: Number(f.bonusStamps), startHour: f.startHour === '' ? null : f.startHour, endHour: f.endHour === '' ? null : f.endHour, endsAt: f.endsAt || null, message: f.message || null });
      toast('بدأ عرض «' + f.name + '»'); onSaved();
    } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <Modal title="عرض جديد" onClose={onClose} width={760}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="اسم العرض" id="on" error={tried && f.name.trim().length < 2 ? 'اكتب اسماً للعرض' : ''}><input id="on" className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="مثال: ثلاثاء الهدوء" aria-invalid={tried && f.name.trim().length < 2} /></Field>
        <div>
          <span className="label">ماذا يحصل العميل؟</span>
          <div className="grid-3" style={{ marginTop: 8 }}>
            {Object.entries(KIND).map(([k, l]) => (
              <button type="button" key={k} onClick={() => set('kind', k)} aria-pressed={f.kind === k} className="tile" style={{ padding: 14, textAlign: 'right', border: f.kind === k ? '2.5px solid var(--teal)' : '1.5px solid var(--line)', background: f.kind === k ? 'var(--teal-xl)' : '#fff' }}>
                <b>{l}</b><div className="hint">{k === 'multiplier' ? 'على كل فاتورة' : k === 'bonus_stamp' ? 'في الزيارة' : 'بدون مكافأة'}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="grid-3">
          {f.kind === 'multiplier' && <Field label="المضاعف" id="om"><select id="om" className="select" value={f.multiplier} onChange={(e) => set('multiplier', e.target.value)}>{[1.5, 2, 3].map((v) => <option key={v} value={v}>×{v}</option>)}</select></Field>}
          {f.kind === 'bonus_stamp' && <Field label="أختام إضافية" id="ob"><select id="ob" className="select" value={f.bonusStamps} onChange={(e) => set('bonusStamps', e.target.value)}>{[1, 2, 3].map((v) => <option key={v} value={v}>+{v}</option>)}</select></Field>}
          <Field label="الجمهور" id="oa"><select id="oa" className="select" value={f.audience} onChange={(e) => set('audience', e.target.value)}>{Object.entries(AUD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="ينتهي في" id="oe" hint="اتركه فارغاً ليستمر"><input id="oe" className="input ltr" type="date" value={f.endsAt} onChange={(e) => set('endsAt', e.target.value)} /></Field>
        </div>
        <div>
          <span className="label">الأيام (اختياري)</span>
          <div className="row" style={{ flexWrap: 'wrap', marginTop: 8, gap: 6 }}>
            {DAYS.map((d, i) => <button type="button" key={i} className={'chip' + (f.weekdays.includes(i) ? ' chip-good' : '')} style={{ border: f.weekdays.includes(i) ? '1.5px solid var(--good)' : '1.5px solid var(--line)', height: 34 }} aria-pressed={f.weekdays.includes(i)} onClick={() => set('weekdays', f.weekdays.includes(i) ? f.weekdays.filter((x) => x !== i) : [...f.weekdays, i])}>{d}</button>)}
          </div>
        </div>
        <div className="grid-2">
          <Field label="من الساعة" id="osh" hint="بتوقيت مسقط، اختياري"><input id="osh" className="input ltr num" type="number" min="0" max="23" value={f.startHour ?? ''} onChange={(e) => set('startHour', e.target.value === '' ? null : Number(e.target.value))} /></Field>
          <Field label="إلى الساعة" id="oeh"><input id="oeh" className="input ltr num" type="number" min="1" max="24" value={f.endHour ?? ''} onChange={(e) => set('endHour', e.target.value === '' ? null : Number(e.target.value))} /></Field>
        </div>
        <Field label="رسالة للعملاء" id="omsg" hint="يمكنك استخدام {الاسم} و{المحل} و{النقاط}"><textarea id="omsg" className="textarea" value={f.message} onChange={(e) => set('message', e.target.value)} /></Field>
        {preview && <div style={{ background: 'var(--teal-xl)', borderRadius: 16, padding: 14 }}><div className="hint">معاينة</div>{preview}</div>}
        <div className="row" style={{ justifyContent: 'space-between' }}><span>إرسال عبر واتساب للموافقين</span><Switch checked={f.sendWhatsapp} onChange={(v) => set('sendWhatsapp', v)} label="إرسال عبر واتساب" /></div>
        <div className="row"><button className="btn btn-primary btn-lg">ابدأ العرض</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

function SendResult({ c, r, onClose }) {
  return (
    <Modal title={'رسائل «' + c.name + '»'} onClose={onClose} width={620}>
      {r.sent > 0 && <p>أُرسلت <b className="num">{r.sent}</b> رسالة عبر واتساب.</p>}
      {r.links > 0 && <p className="muted">واتساب للأعمال غير مربوط بعد، لذلك جهّزنا روابط جاهزة. اضغط على أي اسم لفتح المحادثة والرسالة مكتوبة. اربط واتساب من الإعدادات ليصبح الإرسال تلقائياً.</p>}
      {r.total === 0 && <p className="muted">لا يوجد عملاء في هذا الجمهور حالياً.</p>}
      <div style={{ maxHeight: 360, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {r.items.filter((i) => i.link && i.status !== 'sent').map((i) => <a key={i.customerId} href={i.link} target="_blank" rel="noopener" className="row" style={{ justifyContent: 'space-between', padding: '10px 12px', borderRadius: 12, background: 'var(--teal-xl)', textDecoration: 'none', color: 'var(--ink)' }}><span>{i.name}</span><Icon name="wa" size={18} /></a>)}
      </div>
      <button className="btn btn-primary" onClick={onClose}>تم</button>
    </Modal>
  );
}
