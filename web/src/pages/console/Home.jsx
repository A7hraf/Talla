import { Stars } from './Reviews.jsx';
import { GoalsCard } from './Reports.jsx';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { useSession } from '../../App.jsx';
import { useConsole } from './Layout.jsx';
import { ErrorBox, Icon, Spinner, useLoad, useToast } from '../../ui.jsx';
import WalletPass, { consoleCard } from '../../components/WalletPass.jsx';
import { ago, n, omr, TX_LABEL } from '../../fmt.js';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const hourAr = (h) => (h === 12 ? '12م' : h > 12 ? h - 12 + 'م' : h + 'ص');

export default function Home() {
  const { me } = useSession();
  const { merchant, program } = useConsole();
  const [days, setDays] = useState(30);
  const d = useLoad(() => api.get('/api/console/dashboard?days=' + days), [days]);
  const ins = useLoad(() => api.get('/api/console/insights'), []);
  const camps = useLoad(() => api.get('/api/console/campaigns'), []);
  if (d.error) return <ErrorBox text={d.error} onRetry={d.reload} />;
  if (!d.data || !merchant || !program) return <Spinner />;
  const k = d.data.kpis;
  const first = (me.user.name || '').split(' ')[0];
  const live = camps.data ? camps.data.campaigns.filter((c) => c.status === 'active') : [];
  const sample = { name: 'أحمد البلوشي', code: 'A4471K', stamps: 7, stampsRequired: program.stamps_required, stripIndex: Math.round((7 / program.stamps_required) * 10), points: 230, rewards: 0, tierName: 'عادي' };
  return (
    <>
      <div className="bento">
        <section className="tile tile-mint span-7" style={{ minHeight: 400, display: 'flex', flexDirection: 'column', padding: '34px 38px' }}>
          <span className="chip" style={{ alignSelf: 'flex-start', background: '#fff' }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--good)' }} />{merchant.name}، كل الفروع</span>
          <h1 style={{ fontSize: 52, marginTop: 20, maxWidth: 440 }}>يوم جميل يا {first}</h1>
          <div className="row" style={{ gap: 34, marginTop: 20, position: 'relative', zIndex: 1 }}>
            <Stat v={n(d.data.today.visits)} l="زيارة اليوم" />
            <Stat v={n(k.newMembers)} l={'عضو جديد في ' + days + ' يوماً'} />
            <Stat v={k.returnRate + '%'} l="يرجعون" />
          </div>
          <div className="row" style={{ marginTop: 'auto', paddingTop: 24, flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
            <a href="/staff" className="btn btn-primary btn-lg"><Icon name="scan" />افتح شاشة الكاشير</a>
            <Link to="/app/offers?new=1" className="btn btn-soft btn-lg">عرض جديد</Link>
          </div>
          <img className="tile-3d" src="/img/members.png" alt="" style={{ left: 30, bottom: 26, width: 220 }} />
          <img className="tile-3d" src="/img/mascot.png" alt="" style={{ left: 34, top: 30, width: 118, transform: 'rotate(-12deg)' }} />
        </section>

        <section className="tile span-5" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h2>بطاقتك في المحافظ</h2><span className="muted num">{n(k.members)} عضو</span></div>
          <div className="center" style={{ flex: 1, background: 'var(--teal-xl)', borderRadius: 22, padding: 18 }}>
            <WalletPass {...consoleCard(merchant, program)} card={sample} width={290} />
          </div>
          <Link to="/app/card" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>عدّل التصميم</Link>
        </section>

        <GoalsCard />
        <section className="tile tile-butter span-4" style={{ minHeight: 280 }}>
          <h2>مكافآت استُبدلت</h2>
          <div className="big-num num" style={{ marginTop: 16, color: 'var(--butter-ink)', fontSize: 64 }}>{n(k.rewardsRedeemed)}</div>
          <p style={{ marginTop: 6, color: '#4A3A12', maxWidth: 200 }}>في آخر {days} يوماً. بانتظار الصرف: {n(k.rewardsPending)}.</p>
          <p className="num" style={{ marginTop: 6, color: '#4A3A12', maxWidth: 210, fontSize: 13 }}>قيمة النقاط والكاش باك القائمة: {omr(k.liabilityOmr)}</p>
          <img className="tile-3d" src="/img/gift.png" alt="" style={{ left: 22, bottom: 20, width: 140 }} />
        </section>

        <section className="tile tile-blush span-4" style={{ minHeight: 280 }}>
          <h2>{live.length ? live.length + ' عروض تعمل الآن' : 'لا عروض الآن'}</h2>
          <div className="big-num num" style={{ marginTop: 16, color: 'var(--blush-ink)', fontSize: 64 }}>{n(live.reduce((a, c) => a + c.customers, 0))}</div>
          <p style={{ marginTop: 6, color: '#5A231C', maxWidth: 200 }}>عميلاً استفادوا من العروض النشطة.</p>
          <Link to="/app/offers" className="btn btn-soft btn-sm" style={{ marginTop: 16, color: 'var(--blush-ink)' }}>إدارة العروض</Link>
          <img className="tile-3d" src="/img/megaphone.png" alt="" style={{ left: 18, bottom: 26, width: 150 }} />
        </section>

        <section className="tile span-4" style={{ display: 'flex', flexDirection: 'column', minHeight: 280 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2>الزيارات</h2>
            <div className="seg" role="group" aria-label="الفترة" style={{ background: 'var(--teal-xl)' }}>
              {[7, 30, 90].map((v) => <button key={v} aria-pressed={days === v} onClick={() => setDays(v)} className="num">{v}</button>)}
            </div>
          </div>
          <div className="row num" style={{ gap: 8, marginTop: 6 }}><b className="display" style={{ fontSize: 30 }}>{n(k.visits)}</b>{k.visitsDelta != null && <span className={k.visitsDelta >= 0 ? 'chip chip-good' : 'chip chip-coral'} style={{ direction: 'ltr' }}>{(k.visitsDelta >= 0 ? '+' : '') + k.visitsDelta}%</span>}</div>
          <Bars series={d.data.series} />
        </section>

        <section className="tile span-7" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h2>اقتراحات طلّة</h2><span className="chip chip-sun"><Icon name="sparkle" size={14} />من بيانات زياراتك</span></div>
          {ins.data && ins.data.insights.length === 0 && <p className="muted">ستظهر الاقتراحات بعد أن تتجمّع زيارات كافية.</p>}
          {ins.data && ins.data.insights.slice(0, 4).map((i, x) => <Insight key={x} i={i} />)}
          <Assistant />
        </section>

        <section className="tile span-5">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}><h2>آخر النشاطات</h2><Link to="/app/activity" className="btn btn-ghost btn-sm">السجل الكامل</Link></div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {d.data.activity.map((a) => (
              <li key={a.id} className="row" style={{ padding: '10px 0', borderTop: '1px solid #EDF2F1', alignItems: 'flex-start' }}>
                <span className="avatar" style={{ width: 36, height: 36, fontSize: 15, background: a.flagged ? '#FFE4DF' : 'var(--teal-xl)', color: a.flagged ? 'var(--bad)' : 'var(--teal-d)' }}>{a.customer[0]}</span>
                <div style={{ flex: 1, lineHeight: 1.45 }}>
                  <div><b style={{ fontWeight: 600 }}>{a.customer}</b> <span className="muted">{TX_LABEL[a.type]}{a.amount_omr ? ' · ' + omr(a.amount_omr) : ''}{a.campaign ? ' · ' + a.campaign : ''}</span></div>
                  <div className="hint">{[a.branch, a.staff].filter(Boolean).join('، ')}{a.flagged ? ' · مشبوه' : ''}</div>
                </div>
                <span className="hint num" style={{ whiteSpace: 'nowrap' }}>{ago(a.created_at)}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="tile span-4" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h2>رأي العملاء</h2><Link to="/app/reviews" className="btn btn-ghost btn-sm">الكل</Link></div>
          <div className="row num" style={{ gap: 10 }}><b className="display" style={{ fontSize: 44, lineHeight: 1 }}>{d.data.rating.n ? d.data.rating.avg.toFixed(1) : '—'}</b><div><Stars value={d.data.rating.avg} size={18} /><div className="hint">{n(d.data.rating.n)} تقييم · {d.data.rating.low} منخفض</div></div></div>
          {d.data.rating.recent.map((f, x) => <div key={x} className="quote"><p>«{f.comment}»</p><span className="hint">{f.customer}{f.branch ? ' · ' + f.branch : ''} · {f.rating}/5</span></div>)}
        </section>
        <section className="tile tile-mint span-3" style={{ minHeight: 250 }}>
          <h2 style={{ maxWidth: 160 }}>أصدقاء دعاهم عملاؤك</h2>
          <div className="big-num num" style={{ marginTop: 12, fontSize: 56, color: 'var(--teal-d)' }}>{n(d.data.referrals.joined)}</div>
          <p className="num" style={{ color: 'var(--ink-2)', maxWidth: 170 }}>انضموا في آخر {days} يوماً، و{n(d.data.referrals.converted)} منهم زاروا.</p>
          <img className="tile-3d" src="/img/members.png" alt="" style={{ left: 12, bottom: 14, width: 96 }} />
        </section>
        <section className="tile span-12" style={{ order: 1 }}><h2 style={{ marginBottom: 12 }}>متى يأتي عملاؤك</h2><Heat heat={d.data.heat} /></section>

        <section className="tile span-5">
          <h2 style={{ marginBottom: 8 }}>الفروع</h2>
          {d.data.branches.map((b) => {
            const max = Math.max(1, ...d.data.branches.map((x) => x.visits));
            return (
              <div key={b.id} style={{ padding: '12px 0', borderTop: '1px solid #EDF2F1' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><b>{b.name}</b><span className="num muted">{n(b.visits)} زيارة · {n(b.rewards)} مكافأة</span></div>
                <div style={{ height: 12, borderRadius: 6, background: 'var(--teal-xl)', marginTop: 8, overflow: 'hidden' }}><div style={{ width: (b.visits / max) * 100 + '%', height: '100%', borderRadius: 6, background: 'var(--teal)' }} /></div>
                {b.flagged > 0 && <p className="error-text" style={{ marginTop: 6 }}>{b.flagged} أختام يدوية مشبوهة. <Link to="/app/team">راجع الفريق</Link></p>}
              </div>
            );
          })}
        </section>
      </div>
    </>
  );
}

function Stat({ v, l }) {
  return <div><div className="display num" style={{ fontWeight: 800, fontSize: 42, lineHeight: 1, color: 'var(--teal-d)' }}>{v}</div><div style={{ fontSize: 14, color: 'var(--ink-2)', marginTop: 4 }}>{l}</div></div>;
}

function Bars({ series }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...series.map((s) => s.visits));
  const step = series.length > 40 ? Math.ceil(series.length / 30) : 1;
  const data = [];
  for (let i = 0; i < series.length; i += step) {
    const chunk = series.slice(i, i + step);
    data.push({ day: chunk[chunk.length - 1].day, visits: chunk.reduce((a, c) => a + c.visits, 0), promo: chunk.some((c) => c.promo) });
  }
  const m2 = Math.max(1, ...data.map((s) => s.visits));
  const h = hover != null ? data[hover] : null;
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', marginTop: 10 }}>
      <div className="hint num" style={{ minHeight: 20 }}>{h ? new Intl.DateTimeFormat('ar-OM-u-nu-latn', { day: 'numeric', month: 'short' }).format(new Date(h.day)) + ': ' + h.visits + ' زيارة' + (h.promo ? ' · يوم عرض' : '') : 'الأصفر: أيام فيها عرض'}</div>
      <div style={{ flex: 1, minHeight: 110, display: 'flex', alignItems: 'flex-end', gap: 3 }} onMouseLeave={() => setHover(null)}>
        {data.map((s, i) => (
          <button key={s.day} aria-label={s.day + ': ' + s.visits + ' زيارة'} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)}
            style={{ flex: 1, border: 0, padding: 0, borderRadius: '6px 6px 3px 3px', minHeight: 4, height: Math.max(4, (s.visits / m2) * 100) + '%', background: i === data.length - 1 ? 'var(--teal)' : s.promo ? 'var(--saffron)' : '#9FD6CF', opacity: hover == null || hover === i ? 1 : 0.55 }} />
        ))}
      </div>
      <span className="sr">{max}</span>
    </div>
  );
}

function Heat({ heat }) {
  const [cell, setCell] = useState(null);
  const order = [6, 0, 1, 2, 3, 4, 5];
  const hours = Array.from({ length: 15 }, (_, i) => i + 7);
  const map = new Map(heat.map((x) => [x.dow + ':' + x.hour, x.n]));
  const max = Math.max(1, ...heat.map((x) => x.n));
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '64px repeat(15, minmax(0,1fr))', gap: 4, alignItems: 'center' }}>
        <span />
        {hours.map((h) => <span key={h} className="hint num" style={{ fontSize: 11, textAlign: 'center' }}>{hourAr(h)}</span>)}
        {order.map((dw) => [
          <span key={'l' + dw} className="hint">{DAYS[dw]}</span>,
          ...hours.map((h) => {
            const v = map.get(dw + ':' + h) || 0;
            return <button key={dw + ':' + h} aria-label={DAYS[dw] + ' ' + hourAr(h) + ': ' + v} onMouseEnter={() => setCell([dw, h, v])} onFocus={() => setCell([dw, h, v])}
              style={{ height: 24, border: 0, padding: 0, borderRadius: 6, background: v ? `rgba(14,124,123,${0.12 + 0.85 * (v / max)})` : '#F2F6F5' }} />;
          })
        ])}
      </div>
      <p className="hint" style={{ marginTop: 10 }}>{cell ? DAYS[cell[0]] + ' ' + hourAr(cell[1]) + ': ' + cell[2] + ' زيارة في آخر 4 أسابيع' : 'مرّر على أي خانة لترى عدد الزيارات. الأغمق أزحم.'}</p>
    </div>
  );
}

function Insight({ i }) {
  const nav = useNavigate();
  const tone = { warn: ['#FFF1CF', 'var(--butter-ink)'], good: ['#DDF3EA', 'var(--good)'], idea: ['var(--teal-xl)', 'var(--teal-d)'], alert: ['#FFE4DF', 'var(--bad)'] }[i.tone] || ['var(--teal-xl)', 'var(--teal-d)'];
  const go = () => {
    if (!i.action) return;
    if (i.action.type === 'campaign') nav('/app/offers?new=1&preset=' + i.action.preset + (i.action.weekday != null ? '&wd=' + i.action.weekday + '&sh=' + i.action.startHour + '&eh=' + i.action.endHour : ''));
    else if (i.action.type === 'team') nav('/app/team');
    else if (i.action.type === 'reviews') nav('/app/reviews?');
    else nav('/app/customers' + (String(i.action.audience || '').startsWith('near_') ? '?segment=all' : ''));
  };
  return (
    <div className="row" style={{ background: tone[0], borderRadius: 18, padding: '14px 16px', alignItems: 'flex-start' }}>
      <span style={{ color: tone[1], marginTop: 2 }}><Icon name={i.tone === 'alert' ? 'alert' : 'sparkle'} /></span>
      <div style={{ flex: 1 }}><b style={{ color: tone[1] }}>{i.title}</b><p style={{ fontSize: 14, color: 'var(--ink-2)', marginTop: 2 }}>{i.body}</p></div>
      {i.action && <button className="btn btn-soft btn-sm" onClick={go}>{i.action.type === 'campaign' ? 'جهّز العرض' : i.action.type === 'team' || i.action.type === 'reviews' ? 'راجع' : 'اعرض'}</button>}
    </div>
  );
}

function Assistant() {
  const toast = useToast();
  const [qText, setQ] = useState('');
  const [ans, setAns] = useState(null);
  const [busy, setBusy] = useState(false);
  const ask = async (e) => {
    e.preventDefault(); if (!qText.trim()) return; setBusy(true);
    try {
      const st = await api.get('/api/ai/status').catch(() => null);
      if (st && st.ok) { window.dispatchEvent(new CustomEvent('talla-ask', { detail: qText })); setQ(''); return; }
      setAns(await api.post('/api/console/assistant', { question: qText }));
    } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={ask} style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label htmlFor="ask" className="label">اسأل مساعد طلّة</label>
      <div className="row">
        <input id="ask" className="input" placeholder="مثال: كيف أرجّع العملاء المنقطعين؟" value={qText} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-sun" disabled={busy}>{busy ? '…' : 'اسأل'}</button>
      </div>
      {ans && <div style={{ background: 'var(--teal-xl)', borderRadius: 16, padding: 14, whiteSpace: 'pre-wrap', fontSize: 14 }}>{ans.answer}{!ans.ai && <div className="hint" style={{ marginTop: 6 }}>إجابة من القواعد الذكية. المساعد الذكي الكامل يفعّله مدير المنصة لباقتك.</div>}</div>}
    </form>
  );
}
