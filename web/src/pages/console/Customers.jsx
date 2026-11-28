import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { Drawer, ErrorBox, Field, Icon, Modal, Spinner, StampDots, useLoad, useToast } from '../../ui.jsx';
import WalletPass from '../../components/WalletPass.jsx';
import { ago, date, dateTime, n, omr, TIER_CHIP, TX_LABEL, daysSince } from '../../fmt.js';

const SEGS = [['all', 'الكل', 'members', ''], ['premium', 'بريميوم وVIP', 'gift', 'tile-butter'], ['at_risk', 'معرّضون للانقطاع', 'megaphone', 'tile-blush'], ['new', 'جدد هذا الشهر', 'cards', 'tile-mint']];

export default function Customers() {
  const [sp, setSp] = useSearchParams();
  const [term, setTerm] = useState('');
  const [debounced, setDebounced] = useState('');
  const seg = sp.get('segment') || 'all';
  const sort = sp.get('sort') || 'last';
  const page = Number(sp.get('page') || 1);
  const [openId, setOpenId] = useState(() => sp.get('open'));
  const [adding, setAdding] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDebounced(term), 250); return () => clearTimeout(t); }, [term]);
  const list = useLoad(() => api.get(`/api/console/customers?segment=${seg}&sort=${sort}&page=${page}&q=${encodeURIComponent(debounced)}`), [seg, sort, page, debounced]);
  const set = (k, v) => { const p = new URLSearchParams(sp); p.set(k, v); if (k !== 'page') p.delete('page'); setSp(p); };
  const counts = list.data ? list.data.counts : null;
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.size)) : 1;
  return (
    <>
      <div className="page-head">
        <div><h1>العملاء</h1><p className="muted num">{counts ? n(counts.all) + ' عضو في البرنامج' : ' '}</p></div>
        <div className="row">
          <a className="btn btn-ghost btn-sm" href="/api/console/customers.csv"><Icon name="download" size={18} />تصدير</a>
          <button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} />عميل جديد</button>
        </div>
      </div>
      <div className="bento">
        {SEGS.map(([id, label, img, tint]) => (
          <button key={id} onClick={() => set('segment', id)} aria-pressed={seg === id} className={'tile span-3 ' + tint}
            style={{ textAlign: 'right', border: seg === id ? '3px solid var(--teal)' : '3px solid transparent', minHeight: 140, padding: '18px 20px', cursor: 'pointer' }}>
            <div className="label">{label}</div>
            <div className="big-num num" style={{ fontSize: 44, marginTop: 8 }}>{counts ? n(counts[id]) : '–'}</div>
            <img className="tile-3d" src={'/img/' + img + '.png'} alt="" style={{ left: 12, bottom: 10, width: 84 }} />
          </button>
        ))}
      </div>
      <section className="tile" style={{ padding: 0 }}>
        <div className="row" style={{ padding: '16px 20px', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <label className="row" style={{ flex: '0 1 360px', gap: 8, background: 'var(--teal-xl)', borderRadius: 14, padding: '0 14px', height: 46 }}>
            <Icon name="search" size={18} /><span className="sr">بحث</span>
            <input className="input" style={{ border: 0, background: 'transparent', padding: 0, height: 44, boxShadow: 'none' }} placeholder="الاسم أو رقم الهاتف أو رمز البطاقة…" value={term} onChange={(e) => setTerm(e.target.value)} />
          </label>
          <div className="row"><span className="hint">ترتيب</span>
            <select className="select" style={{ width: 170, height: 42 }} value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="ترتيب">
              <option value="last">آخر زيارة</option><option value="points">النقاط</option><option value="visits">عدد الزيارات</option><option value="joined">الأحدث انضماماً</option><option value="name">الاسم</option>
            </select>
          </div>
        </div>
        {list.error ? <ErrorBox text={list.error} onRetry={list.reload} /> : !list.data ? <Spinner /> : list.data.customers.length === 0 ? (
          <div className="empty"><img src="/img/members.png" alt="" width="120" /><h3>{debounced ? 'لا يوجد عميل بهذا البحث' : 'لا يوجد عملاء في هذه الشريحة'}</h3><p className="muted">{debounced ? 'جرّب جزءاً من الاسم أو آخر 4 أرقام من الهاتف.' : 'شارك رابط الانضمام من الإعدادات ليبدأ العملاء بالانضمام.'}</p></div>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>العميل</th><th>الفئة</th><th>البطاقة</th><th>النقاط</th><th>الزيارات</th><th>آخر زيارة</th></tr></thead>
              <tbody>
                {list.data.customers.map((c) => (
                  <tr key={c.id} className="click" onClick={() => setOpenId(c.id)}>
                    <td><button style={{ border: 0, background: 'transparent', padding: 0, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right' }} aria-label={'افتح ' + c.name}>
                      <span className="avatar" style={{ background: 'var(--teal-xl)', color: 'var(--teal-d)' }}>{c.name[0]}</span>
                      <span><b style={{ display: 'block', fontWeight: 600 }}>{c.name}</b><span className="hint ltr num" style={{ display: 'block' }}>{c.phone}</span></span>
                    </button></td>
                    <td><span className={TIER_CHIP[c.tier] || 'chip'}>{c.tierName}</span></td>
                    <td><div className="row" style={{ gap: 8 }}><StampDots filled={c.stamps} total={c.stampsRequired} />{c.rewards > 0 && <span className="chip chip-good">{c.rewards} مكافأة</span>}</div></td>
                    <td className="num"><b>{n(c.points)}</b></td>
                    <td className="num">{n(c.visits)}</td>
                    <td className="num">{(daysSince(c.lastVisitAt) ?? 0) >= 30 ? <span className="chip chip-coral">{ago(c.lastVisitAt)}</span> : ago(c.lastVisitAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data && list.data.total > list.data.size && (
          <div className="row num" style={{ justifyContent: 'space-between', padding: '12px 20px', borderTop: '1px solid #EDF2F1' }}>
            <span className="hint">صفحة {page} من {pages}</span>
            <div className="row"><button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => set('page', page - 1)}>السابق</button><button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => set('page', page + 1)}>التالي</button></div>
          </div>
        )}
      </section>
      {openId && <CustomerDrawer id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} />}
      {adding && <AddCustomer onClose={() => setAdding(false)} onDone={(c) => { setAdding(false); list.reload(); setOpenId(c.id); }} />}
    </>
  );
}

function CustomerDrawer({ id, onClose, onChanged }) {
  const toast = useToast();
  const { merchant, program } = useConsole();
  const d = useLoad(() => api.get('/api/console/customers/' + id), [id]);
  const [mode, setMode] = useState(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const c = d.data && d.data.customer;
  const act = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast(msg); setMode(null); setAmount(''); d.reload(); onChanged(); } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Drawer title={c ? c.name : 'العميل'} onClose={onClose}>
      <div className="row" style={{ padding: '18px 22px', borderBottom: '1px solid #EDF2F1' }}>
        {c && <span className="avatar" style={{ width: 48, height: 48, background: 'var(--teal-xl)', color: 'var(--teal-d)' }}>{c.name[0]}</span>}
        <div style={{ flex: 1 }}>{c && <><b style={{ fontSize: 18 }}>{c.name}</b> <span className={TIER_CHIP[c.tier]}>{c.tierName}</span><div className="hint ltr num">{c.phone} · {c.code}</div></>}</div>
        <button className="icon-btn" onClick={onClose} aria-label="إغلاق"><Icon name="x" /></button>
      </div>
      {!c ? <Spinner /> : (
        <div style={{ flex: 1, overflow: 'auto', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="center" style={{ background: 'var(--teal-xl)', borderRadius: 22, padding: 16 }}>
            <WalletPass merchant={{ name: merchant.name, logoLetter: merchant.logo_letter, logoColor: merchant.logo_color }} theme={program.theme} color={program.color} card={c} width={300} qrSrc={'/api/public/card/' + c.cardToken + '/qr.svg'} />
          </div>
          <div className="grid-3">
            <MiniStat l="قيمة النقاط" v={omr(c.pointsValueOmr)} />
            <MiniStat l="كاش باك" v={omr(c.cashback)} />
            <MiniStat l="إجمالي صرفه" v={omr(c.totalSpent)} />
          </div>
          {c.nextTier && (
            <div>
              <div className="row num" style={{ justifyContent: 'space-between', fontSize: 14 }}><span>باقي {n(c.nextTier.remaining)} نقطة للوصول إلى {c.nextTier.name}</span><span className="muted">{Math.round((c.lifetimePoints / c.nextTier.minPoints) * 100)}%</span></div>
              <div style={{ height: 10, borderRadius: 5, background: 'var(--teal-xl)', marginTop: 6, overflow: 'hidden' }}><div style={{ height: '100%', width: Math.min(100, (c.lifetimePoints / c.nextTier.minPoints) * 100) + '%', background: 'linear-gradient(270deg, var(--teal), var(--saffron))' }} /></div>
            </div>
          )}
          {mode === 'visit' ? (
            <form className="tile tile-mint" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }} onSubmit={(e) => { e.preventDefault(); act(() => api.post('/api/staff/visit', { customerId: c.id, amountOmr: Number(amount) || 0 }), 'سُجّلت الزيارة وتحدّثت البطاقة'); }}>
              <Field label="مبلغ الفاتورة (ر.ع)" id="amt" hint={'يكسب ' + n(Math.floor((Number(amount) || 0) * program.points_per_omr * c.multiplier)) + ' نقطة + ختم'}><input id="amt" className="input ltr num" inputMode="decimal" placeholder="0.000" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
              <div className="row"><button className="btn btn-primary" disabled={busy}>سجّل الزيارة</button><button type="button" className="btn btn-ghost" onClick={() => setMode(null)}>إلغاء</button></div>
            </form>
          ) : (
            <div className="grid-2">
              <button className="btn btn-primary" onClick={() => setMode('visit')}>سجّل زيارة</button>
              <button className="btn btn-sun" disabled={c.rewards < 1 || busy} onClick={() => act(() => api.post('/api/staff/redeem-reward', { customerId: c.id }), 'صُرفت المكافأة')}>{c.rewards > 0 ? 'اصرف ' + program.reward_text : 'لا مكافأة بعد'}</button>
              <button className="btn btn-soft" onClick={() => setMode('adjust')}>تعديل يدوي</button>
              <button className="btn btn-soft" onClick={() => setMode('wa')}><Icon name="wa" size={18} />واتساب</button>
            </div>
          )}
          {mode === 'adjust' && <AdjustModal c={c} onClose={() => setMode(null)} onSave={(b) => act(() => api.post('/api/console/customers/' + c.id + '/adjust', b), 'حُفظ التعديل')} />}
          {mode === 'wa' && <WaModal c={c} merchant={merchant} onClose={() => setMode(null)} />}
          <div>
            <h3 style={{ marginBottom: 8 }}>السجل</h3>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {d.data.history.map((t) => (
                <li key={t.id} className="row num" style={{ justifyContent: 'space-between', padding: '9px 0', borderTop: '1px solid #EDF2F1', alignItems: 'flex-start' }}>
                  <span style={{ lineHeight: 1.45 }}>{TX_LABEL[t.type]}{t.amount_omr ? ' · ' + omr(t.amount_omr) : ''}{t.discount_omr ? ' · خصم ' + omr(t.discount_omr) : ''}<span className="hint" style={{ display: 'block' }}>{[t.branch_name, t.staff_name, dateTime(t.created_at)].filter(Boolean).join(' · ')}{t.note && t.type === 'adjust' ? ' · ' + t.note : ''}</span></span>
                  <span style={{ direction: 'ltr', fontWeight: 600, color: t.points_delta < 0 ? 'var(--bad)' : 'var(--good)', whiteSpace: 'nowrap' }}>{t.points_delta ? (t.points_delta > 0 ? '+' : '') + t.points_delta : t.stamps_delta ? '+' + t.stamps_delta + ' ختم' : t.rewards_delta < 0 ? '−1 مكافأة' : ''}</span>
                </li>
              ))}
            </ol>
            <p className="hint" style={{ marginTop: 8 }}>عضو منذ {date(c.joinedAt)}</p>
          </div>
        </div>
      )}
    </Drawer>
  );
}

const MiniStat = ({ l, v }) => <div style={{ background: 'var(--teal-xl)', borderRadius: 14, padding: '10px 12px' }}><div className="hint">{l}</div><div className="num" style={{ fontWeight: 600 }}>{v}</div></div>;

function AdjustModal({ c, onClose, onSave }) {
  const [f, setF] = useState({ points: 0, stamps: 0, rewards: 0, note: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={'تعديل بطاقة ' + c.name} onClose={onClose}>
      <p className="muted">استخدم أرقاماً سالبة للخصم. يُسجَّل التعديل باسمك مع السبب.</p>
      <div className="grid-3">
        <Field label="نقاط" id="ap"><input id="ap" className="input num ltr" type="number" value={f.points} onChange={set('points')} /></Field>
        <Field label="أختام" id="as"><input id="as" className="input num ltr" type="number" value={f.stamps} onChange={set('stamps')} /></Field>
        <Field label="مكافآت" id="ar"><input id="ar" className="input num ltr" type="number" value={f.rewards} onChange={set('rewards')} /></Field>
      </div>
      <Field label="السبب" id="an"><input id="an" className="input" required minLength={3} value={f.note} onChange={set('note')} placeholder="مثال: نسي الكاشير الختم يوم الأحد" /></Field>
      <div className="row"><button className="btn btn-primary" disabled={f.note.trim().length < 3} onClick={() => onSave({ points: Number(f.points) || 0, stamps: Number(f.stamps) || 0, rewards: Number(f.rewards) || 0, note: f.note })}>احفظ التعديل</button><button className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
    </Modal>
  );
}

function WaModal({ c, merchant, onClose }) {
  const toast = useToast();
  const [text, setText] = useState('هلا ' + c.name.split(' ')[0] + '! عندك ' + c.points + ' نقطة في ' + merchant.name + '. نتشرف بطلّتك.');
  const send = async () => {
    try {
      const r = await api.post('/api/console/customers/' + c.id + '/whatsapp', { text });
      const it = r.items[0];
      if (it && it.status === 'sent') toast('أُرسلت الرسالة عبر واتساب');
      else if (it && it.link) { window.open(it.link, '_blank', 'noopener'); toast('فتحنا واتساب لإرسال الرسالة'); }
      onClose();
    } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <Modal title={'رسالة واتساب إلى ' + c.name} onClose={onClose}>
      <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} aria-label="نص الرسالة" />
      <div className="row"><button className="btn btn-primary" onClick={send}><Icon name="wa" size={18} />أرسل</button><button className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
    </Modal>
  );
}

function AddCustomer({ onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', phone: '', birthday: '' });
  const [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try { const r = await api.post('/api/console/customers', { ...f, birthday: f.birthday || null }); toast('أُضيف ' + r.customer.name); onDone(r.customer); } catch (x) { setErr(x.message); }
  };
  return (
    <Modal title="عميل جديد" onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="الاسم" id="cn"><input id="cn" className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="رقم الهاتف" id="cp" hint="الأرقام العُمانية تُكتب بدون 968"><input id="cp" className="input ltr num" inputMode="tel" required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="9123 4567" /></Field>
        <Field label="تاريخ الميلاد" id="cb" hint="اختياري، لهدية يوم الميلاد"><input id="cb" className="input ltr" type="date" value={f.birthday} onChange={(e) => setF({ ...f, birthday: e.target.value })} /></Field>
        {err && <p className="error-text" role="alert">{err}</p>}
        <div className="row"><button className="btn btn-primary">أضف العميل</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}
