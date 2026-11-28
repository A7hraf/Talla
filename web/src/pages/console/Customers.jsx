import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { Drawer, ErrorBox, Field, Icon, Modal, Spinner, StampDots, useLoad, useToast } from '../../ui.jsx';
import WalletPass, { consoleCard } from '../../components/WalletPass.jsx';
import { CouponModal } from './Rewards.jsx';
import { Stars } from './Reviews.jsx';
import { ago, date, dateTime, n, omr, TIER_CHIP, TX_LABEL, daysSince } from '../../fmt.js';

const SMART = [['churn', 'على وشك الانقطاع', 'sparkle'], ['loyal', 'الأوفياء', 'star'], ['big', 'الأعلى صرفاً', 'gift'], ['birthday', 'عيد ميلاد قريب', 'cake'], ['inactive_new', 'انضموا ولم يزوروا', 'users'], ['rewards', 'لديهم مكافأة', 'gift']];
const RISK = { high: ['chip chip-coral', 'خطر انقطاع'], medium: ['chip chip-sun', 'متأخر'], low: ['chip chip-good', 'منتظم'], new: ['chip', 'جديد'] };
export const riskChip = (s) => { const [c, l] = RISK[(s && s.risk) || 'new']; return <span className={c}>{l}</span>; };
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
  const [importing, setImporting] = useState(false);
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
          <button className="btn btn-ghost btn-sm" onClick={() => setImporting(true)}><Icon name="plus" size={18} />استيراد</button>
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
      <div className="smart-row" role="group" aria-label="شرائح ذكية">
        <span className="chip chip-sun"><Icon name="sparkle" size={14} />شرائح ذكية</span>
        {SMART.map(([id, l, ic]) => <button key={id} className="chip-btn" aria-pressed={seg === id} onClick={() => set('segment', seg === id ? 'all' : id)}><Icon name={ic} size={14} />{l} <b className="num">{counts ? n(counts[id]) : ''}</b></button>)}
        {list.data && list.data.tags.map((t) => <button key={t.tag} className="chip-btn tag" aria-pressed={seg === 'tag:' + t.tag} onClick={() => set('segment', seg === 'tag:' + t.tag ? 'all' : 'tag:' + t.tag)}>#{t.tag} <b className="num">{t.n}</b></button>)}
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
              <thead><tr><th>العميل</th><th>الفئة</th><th>البطاقة</th><th>النقاط</th><th>الزيارات</th><th>آخر زيارة</th><th>التوقّع</th></tr></thead>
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
                    <td className="num">{ago(c.lastVisitAt)}</td>
                    <td>{riskChip(c.smart)}{c.smart && c.smart.nextVisit && c.smart.risk !== 'high' && <div className="hint num">يُتوقّع {date(c.smart.nextVisit)}</div>}</td>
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
      {importing && <ImportModal onClose={() => setImporting(false)} onDone={() => { setImporting(false); list.reload(); }} />}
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
            <WalletPass {...consoleCard(merchant, program, c.tier)} style={c.style} card={c} width={300} qrSrc={'/api/public/card/' + c.cardToken + '/qr.svg'} />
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
          <SmartBox c={c} />
          {(d.data.coupons.length > 0) && <div><h3 style={{ marginBottom: 6 }}>كوبونات فعّالة</h3>{d.data.coupons.map((k) => <div key={k.id} className="coupon-mini"><Icon name="gift" size={16} /><b>{k.title}</b>{k.expires_at && <span className="hint num">حتى {date(k.expires_at)}</span>}</div>)}</div>}
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setMode('edit')}><Icon name="edit" size={16} />تعديل البيانات</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setMode('coupon')}><Icon name="gift" size={16} />أعطه كوبون</button>
          </div>
          {mode === 'edit' && <EditCustomer c={c} onClose={() => setMode(null)} onSaved={() => { setMode(null); d.reload(); onChanged(); }} onDeleted={() => { onChanged(); onClose(); }} />}
          {mode === 'coupon' && <CouponModal customer={c} onClose={() => setMode(null)} onDone={() => { setMode(null); d.reload(); }} />}
          {d.data.feedback.length > 0 && <div><h3 style={{ marginBottom: 6 }}>تقييماته</h3>{d.data.feedback.map((f, i) => <div key={i} className="row" style={{ justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #EDF2F1' }}><span><Stars value={f.rating} size={13} /> {f.comment && <span className="muted">«{f.comment}»</span>}</span><span className="hint num">{ago(f.created_at)}</span></div>)}</div>}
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

function SmartBox({ c }) {
  const s = c.smart || {};
  return (
    <div className="smart-box">
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="row" style={{ gap: 6 }}><Icon name="sparkle" size={16} /><b>قراءة طلّة</b></span>{riskChip(s)}</div>
      <p className="num" style={{ margin: '6px 0 0' }}>
        {s.risk === 'new' ? 'عميل جديد، لا يوجد نمط زيارات بعد.' : <>يزور كل <b>{s.avgGapDays}</b> يوماً تقريباً، وآخر زيارة قبل <b>{s.daysSince}</b> يوماً. {s.risk === 'high' ? 'تأخّر كثيراً عن عادته: كوبون أو رسالة الآن تعيده عادةً.' : s.risk === 'medium' ? 'متأخر قليلاً عن عادته.' : 'الزيارة القادمة متوقعة ' + date(s.nextVisit) + '.'}</>}
      </p>
      {(c.tags || []).length > 0 && <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>{c.tags.map((t) => <span key={t} className="chip">#{t}</span>)}</div>}
      {c.notes && <p className="hint" style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>📝 {c.notes}</p>}
    </div>
  );
}

function EditCustomer({ c, onClose, onSaved, onDeleted }) {
  const toast = useToast();
  const [f, setF] = useState({ name: c.name, phone: c.phone, birthday: c.birthday ? String(c.birthday).slice(0, 10) : '', tags: (c.tags || []).join('، '), notes: c.notes || '', whatsappOptIn: c.whatsappOptIn !== false });
  const save = async (e) => {
    e.preventDefault();
    try { await api.put('/api/console/customers/' + c.id, { ...f, tags: f.tags.split(/[,،]/).map((t) => t.trim()).filter(Boolean) }); toast('حُفظت البيانات'); onSaved(); } catch (x) { toast(x.message, 'err'); }
  };
  const del = async () => {
    if (!window.confirm('حذف ' + c.name + ' وبطاقته وسجله نهائياً؟ لا يمكن التراجع.')) return;
    try { await api.del('/api/console/customers/' + c.id); toast('حُذف العميل'); onDeleted(); } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <Modal title={'تعديل ' + c.name} onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="grid-2">
          <Field label="الاسم" id="en"><input id="en" className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="الهاتف" id="ep"><input id="ep" className="input ltr num" required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <Field label="تاريخ الميلاد" id="eb"><input id="eb" className="input ltr" type="date" value={f.birthday} onChange={(e) => setF({ ...f, birthday: e.target.value })} /></Field>
        <Field label="وسوم" id="et" hint="افصل بفاصلة. مثال: موظف شركة، يحب الكرك"><input id="et" className="input" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></Field>
        <Field label="ملاحظات" id="eno" hint="يراها الكاشير عند مسح البطاقة"><textarea id="eno" className="input" rows={3} maxLength={1000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} style={{ height: 'auto', padding: 12 }} /></Field>
        <label className="row" style={{ gap: 10 }}><input type="checkbox" checked={f.whatsappOptIn} onChange={(e) => setF({ ...f, whatsappOptIn: e.target.checked })} style={{ width: 20, height: 20, accentColor: '#0E7C7B' }} /><span>يوافق على رسائل واتساب</span></label>
        <div className="row"><button className="btn btn-primary">احفظ</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button><button type="button" className="btn btn-ghost" style={{ marginInlineStart: 'auto', color: 'var(--bad)' }} onClick={del}>حذف العميل</button></div>
      </form>
    </Modal>
  );
}

/** Minimal CSV parser (quotes, commas, semicolons, Arabic headers). */
function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cell += ch;
  }
  row.push(cell); if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
const HEAD = { name: ['name', 'الاسم', 'اسم'], phone: ['phone', 'mobile', 'الهاتف', 'الجوال', 'رقم'], birthday: ['birthday', 'birth', 'الميلاد', 'تاريخ الميلاد'], points: ['points', 'النقاط'], stamps: ['stamps', 'الأختام'], tags: ['tags', 'وسوم', 'الوسوم'] };

function ImportModal({ onClose, onDone }) {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const read = async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const text = (await f.text()).replace(/^\uFEFF/, '');
    const all = parseCsv(text); if (all.length < 2) { toast('الملف فارغ', 'err'); return; }
    const head = all[0].map((h) => h.trim().toLowerCase());
    const col = (k) => head.findIndex((h) => HEAD[k].some((x) => h.includes(x)));
    const idx = Object.fromEntries(Object.keys(HEAD).map((k) => [k, col(k)]));
    if (idx.name < 0 || idx.phone < 0) { toast('نحتاج عمودي الاسم والهاتف في أول سطر', 'err'); return; }
    setRows(all.slice(1).map((r) => ({ name: (r[idx.name] || '').trim(), phone: (r[idx.phone] || '').trim(), birthday: idx.birthday >= 0 ? (r[idx.birthday] || '').trim() : null, points: idx.points >= 0 ? Number(r[idx.points]) || 0 : undefined, stamps: idx.stamps >= 0 ? Number(r[idx.stamps]) || 0 : undefined, tags: idx.tags >= 0 ? r[idx.tags] : null })).filter((r) => r.name && r.phone).slice(0, 2000));
  };
  const go = async () => { setBusy(true); try { setResult(await api.post('/api/console/customers/import', { rows })); } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); } };
  return (
    <Modal title="استيراد العملاء" onClose={result ? onDone : onClose}>
      {result ? <>
        <p>أُضيف <b className="num">{result.added}</b> عميلاً، وتُرك <b className="num">{result.skipped}</b> (مسجّلون من قبل أو رقم غير صحيح).</p>
        {result.errors.length > 0 && <ul className="hint">{result.errors.map((e, i) => <li key={i} className="num">سطر {e.row}: {e.error}</li>)}</ul>}
        <button className="btn btn-primary" onClick={onDone}>تم</button>
      </> : <>
        <p className="muted">ملف CSV من Excel أو نظامك القديم. أول سطر للعناوين: <b>الاسم</b> و<b>الهاتف</b> (إلزامي)، و<b>الميلاد</b> (YYYY-MM-DD) و<b>النقاط</b> و<b>الأختام</b> و<b>الوسوم</b> (اختياري).</p>
        <input type="file" accept=".csv,text/csv" onChange={read} aria-label="ملف CSV" />
        {rows && <p className="num">جاهز: {rows.length} عميل. أول اسم: {rows[0] && rows[0].name}</p>}
        <div className="row"><button className="btn btn-primary" disabled={!rows || !rows.length || busy} onClick={go}>{busy ? 'جارٍ الاستيراد…' : 'استورد'}</button><button className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </>}
    </Modal>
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
