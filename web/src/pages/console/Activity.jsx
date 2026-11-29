import { useState } from 'react';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { useSession } from '../../App.jsx';
import { ErrorBox, Icon, Spinner, useLoad, useToast } from '../../ui.jsx';
import { dateTime, n, omr, TX_LABEL } from '../../fmt.js';

export default function Activity() {
  useConsole();
  const { me } = useSession();
  const toast = useToast();
  const [view, setView] = useState('tx');
  const [f, setF] = useState({ type: '', branch: '', staff: '', from: '', to: '', flagged: '' });
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams(Object.entries({ ...f, page }).filter(([, v]) => v)).toString();
  const d = useLoad(() => api.get('/api/console/activity?' + qs), [qs]);
  const br = useLoad(() => api.get('/api/console/branches'), []);
  const staff = useLoad(() => api.get('/api/console/staff'), []);
  const set = (k, v) => { setPage(1); setF({ ...f, [k]: v }); };
  const pages = d.data ? Math.max(1, Math.ceil(d.data.total / d.data.size)) : 1;
  const audit = useLoad(() => (view === 'audit' ? api.get('/api/console/audit') : Promise.resolve(null)), [view]);
  const isOwner = Boolean(me && me.user && me.user.role === 'owner');
  const undo = async (t) => {
    if (!window.confirm('التراجع عن «' + (TX_LABEL[t.type] || t.type) + '» لـ ' + t.customer + '؟ ترجع أرصدته كما كانت قبلها، ويُسجَّل ذلك في سجل التعديلات.')) return;
    try { await api.post('/api/console/activity/' + t.id + '/undo', {}); toast('تم التراجع'); d.reload(); } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <>
      <div className="page-head">
        <div><h1>سجل العمليات</h1><p className="muted">كل ختم ونقطة ومكافأة، بمن سجّلها وأين. للمراجعة والمحاسبة.</p></div>
        <a className="btn btn-soft" href={'/api/console/activity.csv?' + qs}><Icon name="download" size={18} />تصدير CSV</a>
      </div>
      <div className="seg" role="tablist" style={{ alignSelf: 'flex-start', marginBottom: 12 }}>
        <button role="tab" aria-pressed={view === 'tx'} onClick={() => setView('tx')}>العمليات</button>
        <button role="tab" aria-pressed={view === 'audit'} onClick={() => setView('audit')}>سجل التعديلات</button>
      </div>
      {view === 'audit' ? (
        <section className="tile">
          <p className="muted" style={{ marginBottom: 12 }}>كل تراجع أو تعديل رصيد، بمن قام به ومتى، ولا يمكن حذفه.</p>
          {!audit.data ? <Spinner /> : audit.data.audit.length === 0 ? <p className="muted">لا توجد تعديلات بعد.</p> : (
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>الوقت</th><th>من</th><th>الإجراء</th><th>العملية</th><th>التفاصيل</th></tr></thead>
              <tbody>{audit.data.audit.map((a) => (
                <tr key={a.id}><td className="num hint" style={{ whiteSpace: 'nowrap' }}>{dateTime(a.created_at)}</td>
                  <td>{a.actor_name || '—'} <span className="hint">({a.actor_kind === 'staff' ? 'موظف' : 'لوحة التحكم'})</span></td>
                  <td>{a.action === 'undo' ? 'تراجع' : a.action === 'adjust' ? 'تعديل رصيد' : a.action}</td>
                  <td>{TX_LABEL[a.detail && a.detail.type] || (a.detail && a.detail.type) || ''}{a.customer && <div className="hint">{a.customer}</div>}</td>
                  <td className="num hint">{a.detail && a.detail.amount ? omr(a.detail.amount) : ''}{a.detail && a.detail.removed && a.detail.removed.length > 1 ? ' · ' + a.detail.removed.length + ' سجلات' : ''}{a.detail && a.detail.reason ? ' · ' + a.detail.reason : ''}</td></tr>))}
              </tbody>
            </table></div>
          )}
        </section>
      ) : (
      <section className="tile" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="filters">
          <select className="select" aria-label="النوع" value={f.type} onChange={(e) => set('type', e.target.value)}><option value="">كل العمليات</option>{Object.entries(TX_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select className="select" aria-label="الفرع" value={f.branch} onChange={(e) => set('branch', e.target.value)}><option value="">كل الفروع</option>{br.data && br.data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          <select className="select" aria-label="الموظف" value={f.staff} onChange={(e) => set('staff', e.target.value)}><option value="">كل الموظفين</option>{staff.data && staff.data.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <input className="input ltr" type="date" aria-label="من" value={f.from} onChange={(e) => set('from', e.target.value)} />
          <input className="input ltr" type="date" aria-label="إلى" value={f.to} onChange={(e) => set('to', e.target.value)} />
          <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={f.flagged === '1'} onChange={(e) => set('flagged', e.target.checked ? '1' : '')} style={{ width: 18, height: 18, accentColor: '#E0533F' }} />المشبوهة فقط</label>
        </div>
        {d.error ? <ErrorBox text={d.error} /> : !d.data ? <Spinner /> : <>
          <div className="row num" style={{ gap: 22, flexWrap: 'wrap' }}><span><b>{n(d.data.total)}</b> عملية</span><span>المبيعات <b>{omr(d.data.sales)}</b></span><span>الخصومات <b>{omr(d.data.discounts)}</b></span></div>
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>الوقت</th><th>العملية</th><th>العميل</th><th>الفرع · الموظف</th><th>الفاتورة</th><th>التغيير</th>{isOwner && <th><span className="sr-only">تراجع</span></th>}</tr></thead>
            <tbody>{d.data.rows.map((t) => (
              <tr key={t.id} style={t.flagged ? { background: '#FFF4F2' } : undefined}>
                <td className="num hint" style={{ whiteSpace: 'nowrap' }}>{dateTime(t.created_at)}</td>
                <td>{TX_LABEL[t.type] || t.type}{t.flagged && <span className="chip chip-coral" style={{ marginInlineStart: 6 }}>مشبوه</span>}{t.note && ['catalog_redeem', 'coupon_redeem', 'adjust'].includes(t.type) && <div className="hint">{t.note}</div>}{t.note && t.note.startsWith('pos') && <div className="hint ltr">{t.note}</div>}</td>
                <td><b style={{ fontWeight: 600 }}>{t.customer}</b><div className="hint ltr">{t.code}</div></td>
                <td className="hint">{[t.branch, t.staff].filter(Boolean).join(' · ') || '—'}</td>
                <td className="num">{t.amount_omr ? omr(t.amount_omr) : t.discount_omr ? '−' + omr(t.discount_omr) : ''}</td>
                <td className="num" style={{ direction: 'ltr', textAlign: 'right' }}>{[t.points_delta ? (t.points_delta > 0 ? '+' : '') + t.points_delta + ' pts' : '', t.stamps_delta ? (t.stamps_delta > 0 ? '+' : '') + t.stamps_delta + ' ★' : '', t.rewards_delta ? (t.rewards_delta > 0 ? '+' : '') + t.rewards_delta + ' 🎁' : ''].filter(Boolean).join('  ')}</td>
                {isOwner && <td>{t.can_undo && <button className="icon-btn sm" title="تراجع عن هذه العملية" aria-label="تراجع" onClick={() => undo(t)}><Icon name="undo" size={16} /></button>}</td>}
              </tr>))}
            </tbody>
          </table></div>
          {pages > 1 && <div className="row num" style={{ justifyContent: 'space-between' }}><span className="hint">صفحة {page} من {pages}</span><div className="row"><button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</button><button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>التالي</button></div></div>}
        </>}
      </section>
      )}
    </>
  );
}
