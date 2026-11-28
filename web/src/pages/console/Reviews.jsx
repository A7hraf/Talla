import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { ErrorBox, Icon, Spinner, useLoad } from '../../ui.jsx';
import { ago, n } from '../../fmt.js';

export function Stars({ value, size = 16 }) {
  return (
    <span className="row" style={{ gap: 1 }} aria-label={value + ' من 5'}>
      {[1, 2, 3, 4, 5].map((v) => <Icon key={v} name="star" size={size} stroke={1.6} style={{ color: v <= Math.round(value) ? '#E39A0E' : '#C9D6D4' }} fill={v <= Math.round(value) ? '#FFB627' : 'none'} />)}
    </span>
  );
}

export default function Reviews() {
  const [rating, setRating] = useState(0);
  const [shown, setShown] = useState(20);
  const d = useLoad(() => api.get('/api/console/feedback' + (rating ? '?rating=' + rating : '')), [rating]);
  if (d.error) return <ErrorBox text={d.error} />;
  if (!d.data) return <Spinner />;
  const { feedback, summary, byBranch, byStaff } = d.data;
  const dist = [5, 4, 3, 2, 1].map((r) => ({ r, n: summary['r' + r] }));
  const max = Math.max(1, ...dist.map((x) => x.n));
  return (
    <>
      <div className="page-head"><div><h1>التقييمات</h1><p className="muted">رأي العملاء بعد كل زيارة، من بطاقاتهم مباشرة. آخر 90 يوماً.</p></div></div>
      <div className="bento">
        <section className="tile tile-butter span-4" style={{ minHeight: 250 }}>
          <h2>متوسط التقييم</h2>
          <div className="big-num num" style={{ marginTop: 14, color: 'var(--butter-ink)', fontSize: 64 }}>{summary.n ? summary.avg.toFixed(1) : '—'}</div>
          <Stars value={summary.avg} size={22} />
          <p className="num" style={{ marginTop: 8, color: '#4A3A12' }}>من {n(summary.n)} تقييم</p>
        </section>
        <section className="tile span-4">
          <h2 style={{ marginBottom: 12 }}>التوزيع</h2>
          {dist.map((x) => (
            <button key={x.r} className="dist-row" aria-pressed={rating === x.r} onClick={() => { setShown(20); setRating(rating === x.r ? 0 : x.r); }}>
              <span className="num" style={{ width: 18 }}>{x.r}</span><Icon name="star" size={14} style={{ color: '#E39A0E' }} fill="#FFB627" />
              <span className="dist-bar"><span style={{ width: (x.n / max) * 100 + '%', background: x.r <= 2 ? 'var(--coral)' : x.r === 3 ? 'var(--saffron)' : 'var(--teal)' }} /></span>
              <span className="num hint" style={{ width: 30, textAlign: 'left' }}>{x.n}</span>
            </button>
          ))}
          <p className="hint" style={{ marginTop: 8 }}>اضغط على صف لعرض تقييماته فقط.</p>
        </section>
        <section className="tile span-4">
          <h2 style={{ marginBottom: 8 }}>حسب الفرع والموظف</h2>
          {[...byBranch.map((b) => ({ ...b, kind: 'فرع' })), ...byStaff.map((s) => ({ ...s, kind: 'موظف' }))].map((x, i) => (
            <div key={i} className="row" style={{ justifyContent: 'space-between', padding: '9px 0', borderTop: '1px solid #EDF2F1' }}>
              <span><b style={{ fontWeight: 600 }}>{x.name}</b> <span className="hint">{x.kind} · {x.n}</span></span>
              <span className="row num" style={{ gap: 6 }}><b>{x.avg.toFixed(1)}</b><Stars value={x.avg} size={13} /></span>
            </div>
          ))}
          {!byBranch.length && <p className="muted">لا توجد تقييمات بعد.</p>}
        </section>
        <section className="tile span-12">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <h2>{rating ? 'تقييمات ' + rating + ' من 5' : 'آخر التقييمات'}</h2>
            {rating > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setRating(0)}>اعرض الكل</button>}
          </div>
          {feedback.length === 0 && <p className="muted">لا توجد تقييمات هنا بعد.</p>}
          <ol className="review-list">
            {feedback.slice(0, shown).map((f) => (
              <li key={f.id} className={f.rating <= 2 ? 'low' : ''}>
                <span className="avatar" style={{ width: 40, height: 40, background: f.rating <= 2 ? '#FFE4DF' : 'var(--teal-xl)', color: f.rating <= 2 ? 'var(--bad)' : 'var(--teal-d)' }}>{f.customer_name[0]}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><b style={{ fontWeight: 600 }}>{f.customer_name}</b><Stars value={f.rating} size={14} /><span className="hint">{[f.branch_name, f.staff_name].filter(Boolean).join('، ')}</span></div>
                  {f.comment ? <p style={{ marginTop: 4 }}>«{f.comment}»</p> : <p className="hint" style={{ marginTop: 4 }}>بدون تعليق</p>}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                  <span className="hint num" style={{ whiteSpace: 'nowrap' }}>{ago(f.created_at)}</span>
                  {f.rating <= 2 && <Link className="btn btn-soft btn-sm" to={'/app/customers?open=' + f.customer_id}>تواصل معه</Link>}
                </div>
              </li>
            ))}
          </ol>
          {feedback.length > shown && <button className="btn btn-soft btn-sm" style={{ marginTop: 10 }} onClick={() => setShown((s) => s + 20)}>اعرض المزيد ({feedback.length - shown})</button>}
        </section>
      </div>
    </>
  );
}
