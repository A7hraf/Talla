import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { ErrorBox, Field, Icon, Modal, Spinner, useLoad, useToast } from '../../ui.jsx';
import { n, omr, countUnit } from '../../fmt.js';
import { Stars } from './Reviews.jsx';

const DOW = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DOW_S = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const SRC = { link: 'رمز الانضمام', qr: 'رمز الانضمام', counter: 'الكاشير', staff: 'الكاشير', referral: 'دعوة صديق', import: 'استيراد', api: 'نظام الكاشير', pos: 'نظام الكاشير', console: 'لوحة التحكم', whatsapp: 'واتساب', instagram: 'إنستغرام', web: 'الموقع' };
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthName = (ym) => MONTHS[Number(ym.slice(5, 7)) - 1] || ym;

/** Single-series vertical bars, one hue; hover shows the exact value. */
function Bars({ data, value, label, fmt = n, height = 150, highlight }) {
  const max = Math.max(1, ...data.map(value));
  return (
    <div className="vbars" style={{ height }} role="img" aria-label={data.map((d) => label(d) + ': ' + fmt(value(d))).join('، ')}>
      {data.map((d, i) => (
        <div key={i} className="vbar" data-tip={label(d) + ': ' + fmt(value(d))}>
          <span className="vbar-fill" style={{ height: Math.max(2, (value(d) / max) * 100) + '%', opacity: highlight && !highlight(d) ? 0.45 : 1 }} />
          <span className="vbar-x">{label(d)}</span>
        </div>
      ))}
    </div>
  );
}

/** Horizontal bars with labels on the right and values on the left. */
function HBars({ rows, fmt = n }) {
  const max = Math.max(1e-9, ...rows.map((r) => r[1]));
  return (
    <div className="hbars">
      {rows.map(([l, v, sub], i) => (
        <div key={i} className="hbar" data-tip={l + ': ' + fmt(v)}>
          <span className="hbar-l">{l}</span>
          <span className="hbar-track"><span style={{ width: Math.max(1, (v / max) * 100) + '%' }} /></span>
          <span className="hbar-v num">{fmt(v)}{sub != null && <span className="hint"> · {sub}</span>}</span>
        </div>
      ))}
    </div>
  );
}

const Kpi = ({ l, v, sub, tone }) => <div className={'kpi' + (tone ? ' ' + tone : '')}><span className="hint">{l}</span><b className="num">{v}</b>{sub && <span className="hint num">{sub}</span>}</div>;

function GoalsEditor({ goals, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState(Object.fromEntries(goals.map((g) => [g.key, g.target || ''])));
  const save = async (e) => { e.preventDefault(); try { await api.put('/api/console/goals', f); toast('حُفظت الأهداف'); onDone(); } catch (x) { toast(x.message, 'err'); } };
  return (
    <Modal title="أهداف هذا الشهر" onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Field label="أعضاء جدد" id="gm"><input id="gm" className="input ltr num" type="number" min="0" value={f.members} onChange={(e) => setF({ ...f, members: e.target.value })} /></Field>
        <Field label="زيارات" id="gv"><input id="gv" className="input ltr num" type="number" min="0" value={f.visits} onChange={(e) => setF({ ...f, visits: e.target.value })} /></Field>
        <Field label="مبيعات الأعضاء (ر.ع)" id="gs"><input id="gs" className="input ltr num" type="number" min="0" value={f.sales} onChange={(e) => setF({ ...f, sales: e.target.value })} /></Field>
        <div className="row"><button className="btn btn-primary">احفظ</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

export function GoalsCard({ compact }) {
  const g = useLoad(() => api.get('/api/console/goals'), []);
  const [edit, setEdit] = useState(false);
  if (!g.data) return null;
  const NAMES = { members: 'أعضاء جدد', visits: 'زيارات', sales: 'مبيعات' };
  const set = g.data.goals.some((x) => x.target > 0);
  return (
    <section className={'tile ' + (compact ? 'span-12' : 'span-12')} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}><h2>أهداف الشهر</h2><button className="btn btn-ghost btn-sm" onClick={() => setEdit(true)}><Icon name="edit" size={16} />{set ? 'عدّل' : 'حدّد أهدافك'}</button></div>
      {!set ? <p className="muted">حدّد هدفاً للأعضاء الجدد والزيارات والمبيعات، ونتابع تقدّمك يومياً.</p> : (
        <div className="grid-3">
          {g.data.goals.filter((x) => x.target > 0).map((x) => {
            const ahead = x.pct >= x.dayPct;
            return (
              <div key={x.key} className="goal">
                <div className="row" style={{ justifyContent: 'space-between' }}><b>{NAMES[x.key]}</b><span className={'chip ' + (ahead ? 'chip-good' : 'chip-sun')}>{ahead ? 'في الطريق' : 'متأخر'}</span></div>
                <div className="num" style={{ fontSize: 22, fontWeight: 800 }}>{x.key === 'sales' ? omr(x.value) : n(x.value)} <span className="hint">من {x.key === 'sales' ? omr(x.target) : n(x.target)}</span></div>
                <div className="goal-bar"><span style={{ width: Math.min(100, x.pct) + '%' }} /><i style={{ insetInlineStart: x.dayPct + '%' }} title="أين يجب أن تكون اليوم" /></div>
                <span className="hint num">{x.pct}% · مضى {x.dayPct}% من الشهر</span>
              </div>
            );
          })}
        </div>
      )}
      {edit && <GoalsEditor goals={g.data.goals} onClose={() => setEdit(false)} onDone={() => { setEdit(false); g.reload(); }} />}
    </section>
  );
}

export default function Reports() {
  const [days, setDays] = useState(90);
  const [branch, setBranch] = useState('');
  const br = useLoad(() => api.get('/api/console/branches'), []);
  const d = useLoad(() => api.get('/api/console/reports?days=' + days + (branch ? '&branch=' + branch : '')), [days, branch]);
  if (d.error) return <ErrorBox text={d.error} />;
  const r = d.data;
  return (
    <>
      <div className="page-head no-print">
        <div><h1>التقارير</h1><p className="muted">هل البرنامج يربح؟ هل يعود العملاء؟ أي فرع وموظف أفضل؟</p></div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <div className="seg" role="group" aria-label="الفترة">{[30, 90, 180, 365].map((x) => <button key={x} aria-pressed={days === x} onClick={() => setDays(x)}>{x === 365 ? 'سنة' : x + ' يوماً'}</button>)}</div>
          <select className="select" style={{ height: 42, width: 150 }} aria-label="الفرع" value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">كل الفروع</option>{br.data && br.data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          <button className="btn btn-soft" onClick={() => window.print()}><Icon name="download" size={18} />اطبع</button>
        </div>
      </div>
      {!r ? <Spinner /> : (
        <div className="bento report">
          {r.members.total === 0 && (
            <section className="tile tile-mint span-12"><h2>التقارير تمتلئ مع أول العملاء</h2><p style={{ marginTop: 6 }}>سجّل أول زيارة من شاشة الكاشير، أو شارك رمز الانضمام مع عملائك، وستظهر هنا الأرقام تلقائياً.</p>
              <div className="row" style={{ marginTop: 12 }}><a className="btn btn-primary" href="/staff">افتح الكاشير</a><Link className="btn btn-ghost" to="/app/card">صمّم البطاقة</Link></div></section>
          )}
          <GoalsCard />

          <section className="tile tile-butter span-5" style={{ minHeight: 230 }}>
            <h2>عائد البرنامج</h2>
            <p style={{ color: '#4A3A12', marginTop: 4 }}>كل 1 ر.ع تصرفه على المكافآت يقابله</p>
            <div className="big-num num" style={{ fontSize: 60, color: 'var(--butter-ink)', marginTop: 4 }}>{r.roi.perOmr != null ? r.roi.perOmr + ' ر.ع' : '—'}</div>
            <p className="num" style={{ color: '#4A3A12' }}>من مبيعات الأعضاء. مبيعات {omr(r.roi.sales)} مقابل تكلفة مكافآت {omr(r.roi.cost)}.</p>
            <p className="hint" style={{ marginTop: 6 }}>تكلفة المكافأة الواحدة {omr(r.roi.rewardCost)}. <Link to="/app/card">غيّرها في القواعد</Link></p>
          </section>
          <section className="tile span-7">
            <h2 style={{ marginBottom: 10 }}>أين تذهب تكلفة المكافآت</h2>
            <HBars rows={r.roi.breakdown.map(([l, v, c]) => [l, v, c != null ? (c === 1 ? 'مرة واحدة' : c + ' مرة') : null])} fmt={omr} />
            <div className="kpi-row" style={{ marginTop: 14 }}>
              <Kpi l="متوسط الفاتورة" v={omr(r.roi.avgBill)} />
              <Kpi l="قيمة العميل (متوسط ما صرفه)" v={omr(r.members.clv)} />
              <Kpi l="التزامات مفتوحة" v={omr(r.liability.omr)} sub={n(r.liability.points) + ' نقطة · ' + r.liability.rewards + ' مكافأة'} />
            </div>
          </section>

          <section className="tile span-4">
            <h2>نسبة الاستبدال</h2>
            <p className="hint" style={{ marginTop: 2 }}>الصحي بين 20% و30%. أقل يعني أن المكافآت بعيدة أو غير مغرية، وأكثر بكثير يعني أنها سهلة ومكلفة.</p>
            <div className="kpi-row" style={{ marginTop: 12 }}>
              <Kpi l="النقاط المستبدلة" v={r.redemption.pointsRate + '%'} sub={n(r.redemption.pointsSpent) + ' من ' + n(r.redemption.pointsEarned)} tone={r.redemption.pointsRate < 15 ? 'warn' : r.redemption.pointsRate > 45 ? 'warn' : 'good'} />
              <Kpi l="المكافآت المصروفة" v={r.redemption.rewardsRate + '%'} sub={r.redemption.rewardsRedeemed + ' من ' + r.redemption.rewardsEarned} />
            </div>
            {r.redemption.pointsExpired > 0 && <p className="hint num" style={{ marginTop: 8 }}>انتهت صلاحية {n(r.redemption.pointsExpired)} نقطة.</p>}
          </section>
          <section className="tile span-4">
            <h2>العودة</h2>
            <div className="kpi-row" style={{ marginTop: 12 }}>
              <Kpi l="يعودون مرة ثانية" v={r.members.repeatRate + '%'} tone={r.members.repeatRate >= 40 ? 'good' : 'warn'} />
              <Kpi l="كل كم يوم يزور" v={r.members.avgGapDays ? r.members.avgGapDays + ' يوم' : '—'} />
              <Kpi l="زيارات لكل عضو نشط" v={r.members.visitsPerActive} />
            </div>
          </section>
          <section className="tile span-4">
            <h2>الأعضاء</h2>
            <div className="kpi-row" style={{ marginTop: 12 }}>
              <Kpi l="الكل" v={n(r.members.total)} />
              <Kpi l={'نشطون في ' + r.days + ' يوماً'} v={n(r.members.active)} />
              <Kpi l="انضموا" v={n(r.members.joined)} />
            </div>
          </section>

          <section className="tile span-6">
            <h2 style={{ marginBottom: 12 }}>مبيعات الأعضاء شهرياً</h2>
            <Bars data={r.months} value={(m) => m.sales} label={(m) => monthName(m.month)} fmt={omr} />
          </section>
          <section className="tile span-6">
            <h2 style={{ marginBottom: 12 }}>الزيارات شهرياً</h2>
            <Bars data={r.months} value={(m) => m.visits} label={(m) => monthName(m.month)} />
          </section>

          <section className="tile span-7">
            <h2>هل يعود من ينضم؟</h2>
            <p className="hint" style={{ margin: '2px 0 12px' }}>من انضموا في كل شهر: كم منهم زار في الشهر الأول بعده، والثاني، وهكذا.</p>
            <div className="table-wrap"><table className="tbl cohort">
              <thead><tr><th>شهر الانضمام</th><th>العدد</th>{[1, 2, 3, 4, 5].map((k) => <th key={k}>بعد {k}</th>)}</tr></thead>
              <tbody>{r.cohorts.length === 0 && <tr><td colSpan={7} className="muted">لا يوجد أعضاء جدد في آخر 6 أشهر.</td></tr>}{r.cohorts.map((c) => (
                <tr key={c.cohort}><td>{monthName(c.cohort)}</td><td className="num">{c.size}</td>
                  {c.cells.map((v, i) => <td key={i} className="num">{v == null ? <span className="hint">—</span> : <span className="cell" data-tip={v + '% زاروا'} style={{ background: `rgba(14,124,123,${0.08 + (v / 100) * 0.82})`, color: v > 55 ? '#fff' : 'var(--ink)' }}>{v}%</span>}</td>)}
                </tr>))}
              </tbody>
            </table></div>
          </section>
          <section className="tile span-5">
            <h2 style={{ marginBottom: 12 }}>كم مرة يزور الأعضاء</h2>
            <Bars data={r.frequency} value={(f) => f.n} label={(f) => f.bucket} height={130} />
            <p className="hint" style={{ marginTop: 8 }}>عدد الزيارات منذ الانضمام. من زار مرة واحدة هم أفضل فرصة لكوبون عودة.</p>
            <Link className="btn btn-ghost btn-sm" to="/app/customers?segment=inactive_new">انضموا ولم يزوروا</Link>
          </section>

          <section className="tile span-12">
            <h2 style={{ marginBottom: 10 }}>مقارنة الفروع</h2>
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>الفرع</th><th>الزيارات</th><th>الأعضاء النشطون</th><th>يعودون</th><th>المبيعات</th><th>متوسط الفاتورة</th><th>مكافآت صُرفت</th><th>التقييم</th><th>مشبوهة</th></tr></thead>
              <tbody>{r.branches.map((b) => (
                <tr key={b.id}><td><b style={{ fontWeight: 600 }}>{b.name}</b></td><td className="num">{n(b.visits)}</td><td className="num">{n(b.members)}</td>
                  <td className="num">{b.repeatRate}%</td><td className="num">{omr(b.sales)}</td><td className="num">{omr(b.avgBill)}</td><td className="num">{b.rewards}</td>
                  <td>{b.rating ? <span className="row num" style={{ gap: 4 }}>{b.rating}<Stars value={b.rating} size={12} /></span> : '—'}</td>
                  <td className="num">{b.flagged ? <span className="chip chip-coral">{b.flagged}</span> : 0}</td></tr>))}
              </tbody>
            </table></div>
          </section>

          <section className="tile span-12">
            <h2 style={{ marginBottom: 10 }}>أداء الموظفين</h2>
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>الموظف</th><th>زيارات سجّلها</th><th>مبيعات</th><th>مكافآت صرفها</th><th>تقييم العملاء</th><th>تراجع</th><th>مشبوهة</th></tr></thead>
              <tbody>{r.staff.filter((s) => s.visits || s.redemptions).map((s) => (
                <tr key={s.id}><td><b style={{ fontWeight: 600 }}>{s.name}</b></td><td className="num">{n(s.visits)}</td><td className="num">{omr(s.sales)}</td><td className="num">{s.redemptions}</td>
                  <td>{s.rating ? <span className="row num" style={{ gap: 4 }}>{s.rating}<span className="hint">({s.ratings})</span></span> : '—'}</td><td className="num">{s.undos}</td>
                  <td className="num">{s.flagged ? <span className="chip chip-coral">{s.flagged}</span> : 0}</td></tr>))}
              </tbody>
            </table></div>
          </section>

          <section className="tile span-7">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><h2>المستويات</h2><span className="hint">حسب {r.levelMetric}</span></div>
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>المستوى</th><th>يبدأ من</th><th>الأعضاء</th><th>متوسط الصرف</th><th>متوسط الزيارات</th></tr></thead>
              <tbody>{r.levels.map((l) => <tr key={l.key}><td><b style={{ fontWeight: 600 }}>{l.name}</b></td><td className="num">{countUnit(l.min, r.levelUnit)}</td><td className="num">{n(l.n)}</td><td className="num">{omr(l.avgSpend)}</td><td className="num">{l.avgVisits}</td></tr>)}</tbody>
            </table></div>
            <p className="hint" style={{ marginTop: 8 }}>إن كان المستوى الأعلى فارغاً تقريباً فحدّه بعيد. إن كان مزدحماً فهو سهل.</p>
          </section>
          <section className="tile span-5">
            <h2 style={{ marginBottom: 10 }}>أفضل 10 عملاء</h2>
            {r.top.length === 0 && <p className="muted">لا يوجد عملاء بعد.</p>}
            <ol className="top-list">{r.top.map((c, i) => <li key={c.id}><span className="lv num">{i + 1}</span><Link to={'/app/customers?open=' + c.id} style={{ flex: 1 }}>{c.name}</Link><span className="hint num">{c.visits} زيارة</span><b className="num">{omr(c.spent)}</b></li>)}</ol>
          </section>

          <section className="tile span-5">
            <h2 style={{ marginBottom: 12 }}>أي الأيام أنشط</h2>
            <Bars data={DOW.map((x, i) => ({ dow: i, ...(r.weekday.find((w) => w.dow === i) || { visits: 0 }) }))} value={(w) => w.visits} label={(w) => DOW_S[w.dow]} height={130}
              highlight={(w) => w.visits === Math.max(...r.weekday.map((x) => x.visits))} />
          </section>
          <section className="tile span-7">
            <h2 style={{ marginBottom: 10 }}>من أين يأتي الأعضاء</h2>
            <HBars rows={r.sources.map((s) => [SRC[s.source] || s.source, s.n])} />
          </section>
          <section className="tile span-12">
            <h2 style={{ marginBottom: 10 }}>نتائج الكوبونات</h2>
            {r.coupons.length === 0 ? <p className="muted">لم ترسل كوبونات في هذه الفترة.</p> : (
              <div className="table-wrap"><table className="tbl">
                <thead><tr><th>الكوبون</th><th>أُرسل</th><th>استُخدم</th><th>مبيعات المستلمين خلال 14 يوماً</th></tr></thead>
                <tbody>{r.coupons.map((c) => <tr key={c.batch}><td>{c.title}</td><td className="num">{c.issued}</td><td className="num">{c.used} ({c.issued ? Math.round((c.used / c.issued) * 100) : 0}%)</td><td className="num">{omr(c.sales_after)}</td></tr>)}</tbody>
              </table></div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
