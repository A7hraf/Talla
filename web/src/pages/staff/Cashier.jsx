import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useSession } from '../../App.jsx';
import { Field, Icon, Logo, MerchantBadge, Modal, Spinner, StampDots, useToast } from '../../ui.jsx';
import { n, omr, TIER_CHIP, TX_LABEL, ago, leftText } from '../../fmt.js';
import { Strip } from '../../components/WalletPass.jsx';
import Assistant from '../../components/Assistant.jsx';

export default function Cashier() {
  const { me } = useSession();
  if (me === undefined) return <Spinner />;
  if (!me.user) return <StaffLogin />;
  return <Counter />;
}

function StaffLogin() {
  const { refresh } = useSession();
  const [slug, setSlug] = useState(() => localStorage.getItem('talla_slug') || '');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const press = (d) => setPin((p) => (p.length < 6 ? p + d : p));
  const submit = async () => {
    setBusy(true); setErr('');
    try { await api.post('/api/auth/staff-login', { slug: slug.trim().toLowerCase(), pin }); try { localStorage.setItem('talla_slug', slug.trim().toLowerCase()); } catch { /* private mode */ } await refresh(); } catch (x) { setErr(x.message); setPin(''); } finally { setBusy(false); }
  };
  return (
    <div className="public">
      <div className="wrap">
        <div className="row" style={{ justifyContent: 'center', gap: 10 }}><Logo size={52} /><span className="display" style={{ fontWeight: 800, fontSize: 32 }}>طلّة</span></div>
        <div className="tile" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ textAlign: 'center' }}>دخول الكاشير</h2>
          <Field label="رمز المحل" id="slug" hint="يجده المالك في الإعدادات"><input id="slug" className="input ltr" autoCapitalize="none" autoComplete="off" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="alwaha" /></Field>
          <div className="label">رقم الدخول</div>
          <div className="center" style={{ gap: 10, direction: 'ltr' }} aria-live="polite" aria-label={'أُدخل ' + pin.length + ' أرقام'}>
            {[0, 1, 2, 3].map((i) => <span key={i} style={{ width: 18, height: 18, borderRadius: 9, background: i < pin.length ? 'var(--teal)' : 'var(--teal-l)' }} />)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, direction: 'ltr' }}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} className="btn btn-soft btn-lg display" style={{ fontSize: 26 }} onClick={() => press(d)}>{d}</button>)}
            <button className="btn btn-ghost btn-lg" onClick={() => setPin('')} aria-label="مسح">مسح</button>
            <button className="btn btn-soft btn-lg display" style={{ fontSize: 26 }} onClick={() => press('0')}>0</button>
            <button className="btn btn-primary btn-lg" disabled={pin.length < 4 || !slug || busy} onClick={submit} aria-label="دخول"><Icon name="check" /></button>
          </div>
          {err && <p className="error-text" role="alert" style={{ textAlign: 'center' }}>{err}</p>}
        </div>
        <p className="hint" style={{ textAlign: 'center' }}>صاحب المحل؟ <Link to="/login">ادخل لوحة التحكم</Link></p>
      </div>
    </div>
  );
}

function Counter() {
  const { me, logout } = useSession();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState(null);
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState('');
  const [result, setResult] = useState(null);
  const [redeem, setRedeem] = useState(null);
  const [adding, setAdding] = useState(false);
  const [candidates, setCandidates] = useState(null);
  const [today, setToday] = useState(null);
  const [access, setAccess] = useState({ perms: {}, features: {} });
  useEffect(() => { api.get('/api/staff/me').then(setAccess).catch(() => {}); }, []);
  const can = (k) => access.perms[k] !== false;
  const has = (k) => access.features[k] !== false;
  const loadToday = () => api.get('/api/staff/today').then(setToday).catch(() => {});
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState(() => (me.user.kind === 'staff' ? me.user.branch_id : null) || localStorage.getItem('talla_branch') || '');
  const m = me.merchant;
  useEffect(() => { api.get('/api/staff/branches').then((r) => { setBranches(r.branches); if (!branchId && r.branches[0]) setBranchId(r.branches[0].id); }).catch(() => {}); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (branchId) try { localStorage.setItem('talla_branch', branchId); } catch { /* ignore */ } }, [branchId]);
  useEffect(() => { loadToday(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const lookup = async (q) => {
    const v = (q ?? query).trim(); if (!v) return;
    setBusy(true); setResult(null);
    try {
      const res = await api.get('/api/staff/lookup?q=' + encodeURIComponent(v));
      if (res.candidates) { setCandidates(res.candidates); setFound(null); return; }
      setCandidates(null); setFound(res); setAmount('');
    } catch (x) { setFound(null); toast(x.message, 'err'); } finally { setBusy(false); }
  };
  const refreshFound = async (card) => { const r = await api.get('/api/staff/lookup?q=' + encodeURIComponent(card.code)); setFound(r); };
  const visit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api.post('/api/staff/visit', { customerId: found.card.id, amountOmr: Number(amount) || 0, branchId: branchId || null });
      setResult(r.result); setAmount(''); await refreshFound(r.card); loadToday();
      toast(r.result.rewardsDelta > 0 ? 'اكتملت البطاقة! ' + found.card.rewardText + ' جاهزة' : 'سُجّلت الزيارة · +' + r.result.pointsDelta + ' نقطة');
    } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  const doRedeem = async (kind, omrValue) => {
    setBusy(true);
    try {
      if (kind === 'catalog') {
        const r = await api.post('/api/staff/redeem-catalog', { customerId: found.card.id, rewardId: redeem.reward.id, branchId: branchId || null });
        setRedeem(null); await refreshFound(r.card); toast('قدّم ' + r.reward.name + ' · خُصمت ' + r.reward.points + ' نقطة'); return;
      }
      if (kind === 'coupon') {
        const r = await api.post('/api/staff/redeem-coupon', { customerId: found.card.id, couponId: redeem.coupon.id, billOmr: Number(omrValue) || 0, branchId: branchId || null });
        setRedeem(null); await refreshFound(found.card); toast(r.discountOmr ? 'اخصم ' + omr(r.discountOmr) + ' من الفاتورة' : 'استُخدم الكوبون: ' + r.coupon.title); return;
      }
      const url = kind === 'reward' ? '/api/staff/redeem-reward' : kind === 'points' ? '/api/staff/redeem-points' : '/api/staff/redeem-cashback';
      const r = await api.post(url, { customerId: found.card.id, omr: Number(omrValue) || 0, branchId: branchId || null });
      setRedeem(null); await refreshFound(r.card);
      toast(kind === 'reward' ? 'صُرفت ' + found.card.rewardText : 'خصم ' + omr(r.result.discountOmr) + ' من الفاتورة');
    } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  const undo = async (t) => {
    if (!window.confirm('التراجع عن «' + (TX_LABEL[t.type] || t.type) + '» لـ ' + found.card.name + '؟ ترجع أرصدته كما كانت.')) return;
    setBusy(true);
    try { const r = await api.post('/api/staff/undo', { transactionId: t.id }); setResult(null); await refreshFound(r.card); loadToday(); toast('تم التراجع'); } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  const c = found && found.card;
  const lastUndo = found && found.history && found.history.find((t) => t.canUndo);
  return (
    <div style={{ minHeight: '100vh', padding: 14, display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 760, margin: '0 auto' }}>
      <header className="tile row" style={{ padding: '12px 16px', justifyContent: 'space-between' }}>
        <div className="row" style={{ gap: 10 }}><MerchantBadge letter={m.logo_letter} color={m.logo_color} size={40} radius="12px" /><div style={{ lineHeight: 1.3 }}><b>{m.name}</b><div className="hint">{me.user.name}</div></div></div>
        <div className="row">
          {branches.length > 1 && <select className="select" style={{ height: 40, width: 130 }} aria-label="الفرع" value={branchId || ''} onChange={(e) => setBranchId(e.target.value)} disabled={me.user.kind === 'staff' && !!me.user.branch_id}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
          {me.user.kind === 'user' && <Link className="icon-btn" to="/app" aria-label="لوحة التحكم"><Icon name="home" size={20} /></Link>}
          <button className="icon-btn" onClick={logout} aria-label="خروج"><Icon name="logout" size={20} /></button>
        </div>
      </header>

      {today && (
        <div className="shift-bar num" aria-label="ورديتي اليوم">
          <span><b>{today.visits}</b> زيارة</span><span><b>{omr(today.sales)}</b></span><span><b>{today.rewards}</b> مكافأة</span><span><b>{today.joined}</b> عضو جديد</span>
        </div>
      )}
      <section className="tile tile-mint" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <button className="btn btn-primary btn-lg btn-block" onClick={() => setScan(true)}><Icon name="camera" />امسح بطاقة العميل</button>
        <form className="row" onSubmit={(e) => { e.preventDefault(); lookup(); }}>
          <label htmlFor="q" className="sr">رمز البطاقة أو رقم الهاتف</label>
          <input id="q" className="input ltr" autoComplete="off" inputMode="text" placeholder="رمز البطاقة، الهاتف، أو آخر 4 أرقام" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className="btn btn-soft" disabled={busy}>ابحث</button>
        </form>
        {can('register') && <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(true)}><Icon name="plus" size={16} />تسجيل عميل جديد</button>}
        {today && today.recent.length > 0 && !c && (
          <div><span className="label">خدمتهم اليوم</span><div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 6 }}>{today.recent.map((x) => <button key={x.id} className="chip-btn" onClick={() => { setQuery(x.code); lookup(x.code); }}>{x.name}</button>)}</div></div>
        )}
      </section>
      {candidates && (
        <section className="tile" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3>أكثر من عميل بهذه الأرقام. من هو؟</h3>
          {candidates.map((x) => <button key={x.id} className="cand" onClick={() => { setCandidates(null); setQuery(x.code); lookup(x.code); }}><b>{x.name}</b><span className="hint ltr">{x.phone}</span><span className="hint">{x.last_visit_at ? ago(x.last_visit_at) : 'لم يزر'}</span></button>)}
        </section>
      )}

      {busy && !c && <Spinner />}
      {c && (
        <section className="tile" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <span className="avatar" style={{ width: 52, height: 52, background: 'var(--teal-xl)', color: 'var(--teal-d)', fontSize: 22 }}>{c.name[0]}</span>
            <div style={{ flex: 1 }}><h2>{c.name}</h2><div className="row" style={{ gap: 8, marginTop: 4, flexWrap: 'wrap' }}><span className={TIER_CHIP[c.tier]}>{c.tierName}</span><span className="hint ltr">{c.code}</span><span className="hint">آخر زيارة {ago(c.lastVisitAt)}</span></div></div>
          </div>
          <Strip style={c.style} card={c} className={result ? 'pop' : ''} key={c.stripIndex + '-' + c.stamps} />
          <div className="grid-3 keep">
            <Box l="الأختام" v={<><StampDots filled={c.stamps} total={c.stampsRequired} /><div className="num" style={{ marginTop: 4 }}>{c.stamps} / {c.stampsRequired}</div></>} />
            <Box l="النقاط" v={<><b className="display num" style={{ fontSize: 24 }}>{n(c.points)}</b><div className="hint num">= {omr(c.pointsValueOmr)}</div></>} />
            <Box l="مكافآت جاهزة" v={<b className="display num" style={{ fontSize: 24, color: c.rewards ? 'var(--good)' : 'inherit' }}>{c.rewards}</b>} />
          </div>
          {found.liveCampaign && <div className="row" style={{ background: '#FFF1CF', borderRadius: 16, padding: '12px 14px' }}><Icon name="sparkle" /><span>عرض يعمل الآن: <b>{found.liveCampaign.name}</b> {found.liveCampaign.kind === 'multiplier' ? '(×' + found.liveCampaign.multiplier + ' نقاط)' : '(+' + found.liveCampaign.bonusStamps + ' ختم)'}</span></div>}
          {result && (
            <div role="status" className="row pop" style={{ background: result.rewardsDelta ? '#DDF3EA' : 'var(--teal-xl)', borderRadius: 16, padding: '12px 14px' }}>
              <Icon name="check" /><span className="num">+{1 + (result.bonusStamps || 0)} ختم · +{result.pointsDelta} نقطة{result.cashbackDelta ? ' · كاش باك ' + omr(result.cashbackDelta) : ''}{result.tierChanged ? ' · ترقّى إلى ' + c.tierName + '!' : ''}{result.flagged ? ' · سُجّلت كعملية تحتاج مراجعة' : ''}</span>
            </div>
          )}
          {lastUndo && (
            <button className="btn btn-ghost btn-sm undo-btn" disabled={busy} onClick={() => undo(lastUndo)}><Icon name="undo" size={16} />تراجع عن آخر عملية ({TX_LABEL[lastUndo.type] || lastUndo.type})</button>
          )}
          {result && result.birthdayStamps > 0 && (
            <div role="status" className="row pop" style={{ background: '#FFE6A8', borderRadius: 16, padding: '12px 14px' }}><Icon name="cake" /><span>عيد ميلاد سعيد! أُضيفت {result.birthdayStamps} أختام هدية. هنّئ {c.name.split(' ')[0]}.</span></div>
          )}
          {result && result.challengeStamps > 0 && (
            <div role="status" className="row pop" style={{ background: '#DDF3EA', borderRadius: 16, padding: '12px 14px' }}><Icon name="star" /><span>أكمل تحدّي الزيارات! +{result.challengeStamps} ختم هدية.</span></div>
          )}
          {result && result.referrerName && (
            <div role="status" className="row pop" style={{ background: '#FFD9D2', borderRadius: 16, padding: '12px 14px' }}><Icon name="share" /><span>أول زيارة لصديق دعاه {result.referrerName}، وصل له ختم الهدية.</span></div>
          )}
          {can('visit') && <form onSubmit={visit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Field label="مبلغ الفاتورة (ر.ع)" id="amt" hint={'يكسب ' + n(Math.floor((Number(amount) || 0) * found.program.pointsPerOmr * c.multiplier * (found.liveCampaign && found.liveCampaign.kind === 'multiplier' ? found.liveCampaign.multiplier : 1))) + ' نقطة + ختم. اتركه فارغاً لختم فقط.'}>
              <input id="amt" className="input ltr num" inputMode="decimal" placeholder="0.000" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ height: 56, fontSize: 22 }} />
            </Field>
            <div className="row quick-amt" style={{ flexWrap: 'wrap', gap: 6 }}>{[0.5, 1, 2, 5].map((v) => <button type="button" key={v} dir="ltr" className="chip-btn num" onClick={() => setAmount(String(Math.round(((Number(amount) || 0) + v) * 1000) / 1000))}>+{v}</button>)}{amount && <button type="button" className="chip-btn" onClick={() => setAmount('')}>مسح</button>}</div>
            <button className="btn btn-sun btn-lg btn-block" disabled={busy}>سجّل الزيارة</button>
          </form>}
          <div className="grid-3">
            {can('redeemReward') && <button className="btn btn-primary" disabled={!c.rewards || busy} onClick={() => setRedeem({ kind: 'reward' })}>اصرف المكافأة</button>}
            {can('redeemPoints') && has('points') && <button className="btn btn-soft" disabled={c.pointsValueOmr <= 0 || busy} onClick={() => setRedeem({ kind: 'points', max: c.pointsValueOmr })}>استبدل نقاط</button>}
            {can('redeemCashback') && has('cashback') && <button className="btn btn-soft" disabled={c.cashback <= 0 || busy} onClick={() => setRedeem({ kind: 'cashback', max: c.cashback })}>كاش باك</button>}
          </div>
          {can('redeemCoupon') && has('coupons') && found.coupons && found.coupons.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="label">كوبونات العميل</span>
              {found.coupons.map((k) => (
                <div key={k.id} className="coupon-mini" style={{ justifyContent: 'space-between' }}>
                  <span className="row" style={{ gap: 8 }}><Icon name="gift" size={16} /><b>{k.title}</b>{Number(k.min_bill) > 0 && <span className="hint num">فوق {omr(k.min_bill)}</span>}</span>
                  <button className="btn btn-sun btn-sm" disabled={busy} onClick={() => setRedeem({ kind: 'coupon', coupon: k })}>استخدم</button>
                </div>
              ))}
            </div>
          )}
          {can('redeemCatalog') && has('rewards') && found.rewardsMenu && found.rewardsMenu.length > 0 && (
            <div>
              <span className="label">قائمة المكافآت (بالنقاط)</span>
              <div className="menu-row">
                {found.rewardsMenu.map((m) => {
                  const ok = c.points >= m.points;
                  return (
                    <button key={m.id} className={'menu-item' + (ok ? '' : ' locked')} disabled={!ok || busy} onClick={() => setRedeem({ kind: 'catalog', reward: m })} title={ok ? 'استبدل' : 'يحتاج ' + (m.points - c.points) + ' نقطة'}>
                      <img src={'/stamps/' + m.icon + '.png'} alt="" /><b>{m.name}</b><span className="num hint">{n(m.points)} نقطة</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {(found.notes || (found.tags && found.tags.length > 0)) && (
            <div className="smart-box" style={{ padding: '10px 14px' }}>
              {found.tags && found.tags.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{found.tags.map((t) => <span key={t} className="chip">#{t}</span>)}</div>}
              {found.notes && <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>📝 {found.notes}</p>}
            </div>
          )}
          {c.nextTier && <p className="hint num">باقي {leftText(c.nextTier)} للوصول إلى مستوى {c.nextTier.name}.</p>}{c.perk && <p className="hint">⭐ ميزة مستواه: {c.perk}</p>}
          <details><summary className="label" style={{ cursor: 'pointer' }}>آخر العمليات</summary>
            <ol style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>{found.history.map((t) => <li key={t.id} className="row num" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #EDF2F1' }}><span>{TX_LABEL[t.type]}{t.amount_omr ? ' · ' + omr(t.amount_omr) : ''}</span><span className="hint">{ago(t.created_at)}</span></li>)}</ol>
          </details>
        </section>
      )}
      {scan && <Scanner onClose={() => setScan(false)} onCode={(code) => { setScan(false); setQuery(code); lookup(code); }} />}
      {redeem && <RedeemModal kind={redeem.kind} max={redeem.max} item={redeem.reward || redeem.coupon} card={c} program={found.program} busy={busy} onClose={() => setRedeem(null)} onConfirm={(v) => doRedeem(redeem.kind, v)} />}
      {adding && <NewCustomer onClose={() => setAdding(false)} onDone={(card) => { setAdding(false); setQuery(card.code); lookup(card.code); }} />}
      <Assistant variant="staff" />
    </div>
  );
}

const Box = ({ l, v }) => <div style={{ background: 'var(--teal-xl)', borderRadius: 16, padding: '12px 14px' }}><div className="hint">{l}</div>{v}</div>;

function RedeemModal({ kind, max, item, card, program, busy, onClose, onConfirm }) {
  const [v, setV] = useState(max ? String(max) : '');
  if (kind === 'catalog') return (
    <Modal title={'استبدال ' + item.name} onClose={onClose}>
      <div className="row" style={{ gap: 14 }}><img src={'/stamps/' + item.icon + '.png'} alt="" width="72" /><p>سيُخصم <b className="num">{n(item.points)}</b> نقطة من {card.name}. يبقى له <b className="num">{n(card.points - item.points)}</b>.</p></div>
      <div className="row"><button className="btn btn-primary" disabled={busy} onClick={() => onConfirm(0)}>تأكيد</button><button className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
    </Modal>
  );
  if (kind === 'coupon') return (
    <Modal title={'كوبون: ' + item.title} onClose={onClose}>
      {item.kind === 'item' ? <p>قدّم للعميل: <b>{item.title}</b>. يُستخدم الكوبون مرة واحدة.</p> : <Field label="مبلغ الفاتورة قبل الخصم (ر.ع)" id="cbill" hint={item.kind === 'percent' ? 'خصم ' + Number(item.value) + '% يُحسب تلقائياً' : 'خصم ' + Number(item.value).toFixed(3) + ' ر.ع'}><input id="cbill" className="input ltr num" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} autoFocus /></Field>}
      {item.kind === 'percent' && Number(v) > 0 && <p className="num">الخصم: <b>{omr(Math.round(Number(v) * Number(item.value) * 10) / 1000)}</b></p>}
      <div className="row"><button className="btn btn-primary" disabled={busy || (item.kind === 'percent' && !(Number(v) > 0))} onClick={() => onConfirm(v)}>تأكيد</button><button className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
    </Modal>
  );
  const title = kind === 'reward' ? 'صرف ' + card.rewardText : kind === 'points' ? 'استبدال نقاط' : 'استخدام الكاش باك';
  return (
    <Modal title={title} onClose={onClose}>
      {kind === 'reward' ? <p>سيُخصم مكافأة واحدة من بطاقة {card.name}. قدّم له {card.rewardText}.</p> : (
        <>
          <p className="muted num">{kind === 'points' ? 'كل ' + program.redeemPoints + ' نقطة = ' + program.redeemValue.toFixed(3) + ' ر.ع. يمكن الاستبدال كاملاً أو جزئياً.' : 'الرصيد ' + omr(card.cashback) + '.'}</p>
          <Field label="المبلغ المطلوب خصمه (ر.ع)" id="rv" hint={'الحد الأعلى ' + omr(max)}><input id="rv" className="input ltr num" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} /></Field>
        </>
      )}
      <div className="row"><button className="btn btn-primary" disabled={busy || (kind !== 'reward' && !(Number(v) > 0))} onClick={() => onConfirm(v)}>تأكيد</button><button className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
    </Modal>
  );
}

function NewCustomer({ onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', phone: '' });
  const save = async (e) => { e.preventDefault(); try { const r = await api.post('/api/staff/customers', f); toast('سُجّل ' + r.card.name); onDone(r.card); } catch (x) { toast(x.message, 'err'); } };
  return (
    <Modal title="عميل جديد" onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="الاسم" id="nn"><input id="nn" className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="رقم الهاتف" id="np"><input id="np" className="input ltr num" inputMode="tel" required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="9123 4567" /></Field>
        <div className="row"><button className="btn btn-primary">سجّل</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

/** Camera QR scanner: native BarcodeDetector when available, jsQR otherwise. */
function Scanner({ onClose, onCode }) {
  const video = useRef(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let stream, raf, stopped = false, detector = null, jsqr = null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        video.current.srcObject = stream; await video.current.play();
        if ('BarcodeDetector' in window) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        else jsqr = (await import('jsqr')).default;
        const tick = async () => {
          if (stopped) return;
          const v = video.current;
          if (v && v.readyState >= 2) {
            try {
              if (detector) { const r = await detector.detect(v); if (r[0]) return onCode(r[0].rawValue); }
              else {
                canvas.width = v.videoWidth; canvas.height = v.videoHeight; ctx.drawImage(v, 0, 0);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height); const r = jsqr(img.data, img.width, img.height);
                if (r && r.data) return onCode(r.data);
              }
            } catch { /* keep scanning */ }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch { setErr('لا يمكن فتح الكاميرا. اسمح للمتصفح باستخدامها، أو اكتب رمز البطاقة.'); }
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach((t) => t.stop()); };
  }, [onCode]);
  return (
    <Modal title="امسح رمز البطاقة" onClose={onClose}>
      {err ? <p className="error-text">{err}</p> : <div style={{ position: 'relative', borderRadius: 20, overflow: 'hidden', background: '#000', aspectRatio: '1' }}>
        <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: '18%', border: '4px solid var(--saffron)', borderRadius: 24 }} />
      </div>}
      <p className="hint">وجّه الكاميرا نحو رمز QR في بطاقة العميل.</p>
    </Modal>
  );
}
