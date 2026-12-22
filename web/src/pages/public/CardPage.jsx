import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { ErrorBox, LangSwitch, Icon, Logo, Spinner, StampDots, useLoad, useToast } from '../../ui.jsx';
import WalletPass, { FlipHint } from '../../components/WalletPass.jsx';
import Tilt from '../../components/Tilt.jsx';
import { n, omr, TX_LABEL, date, leftText, countUnit } from '../../fmt.js';
import { FINISHES } from '../../../../shared/materials.js';

export default function CardPage() {
  const { token } = useParams();
  const toast = useToast();
  const d = useLoad(() => api.get('/api/public/card/' + token), [token]);
  const [side, setSide] = useState('front');
  const [moment, setMoment] = useState(null);
  // Live card: while the page is open, a stamp added at the till appears here within seconds, with a little ceremony.
  useEffect(() => {
    if (!d.data) return undefined;
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const next = await api.get('/api/public/card/' + token);
        const a = d.data.card, b = next.card;
        const changed = a.stamps !== b.stamps || a.rewards !== b.rewards || a.points !== b.points || a.tier !== b.tier || a.cashback !== b.cashback;
        if (changed) {
          const order = ((next.levels && next.levels.list) || []).map((t) => t.key);
          const ev = b.rewards > a.rewards ? { kind: 'reward', text: b.rewardText }
            : a.tier !== b.tier && order.indexOf(b.tier) > order.indexOf(a.tier) ? { kind: 'level', text: b.tierName }
            : b.stamps > a.stamps ? { kind: 'stamp', n: b.stamps - a.stamps, left: b.stampsRequired - b.stamps }
            : b.points > a.points ? { kind: 'points', n: b.points - a.points } : null;
          d.setData(next);
          if (ev) setMoment({ ...ev, id: Date.now() });
        }
      } catch { /* offline for a moment: try again next tick */ } finally { busy = false; }
    };
    const t = setInterval(tick, 6000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [d.data, token]); // eslint-disable-line react-hooks/exhaustive-deps
  if (d.error) return <div className="public"><div className="wrap"><ErrorBox text={d.error} /></div></div>;
  if (!d.data) return <Spinner />;
  const { merchant, card, history, wallet, feedbackAsk, referral, birthdayStamps, design, branches, rewardsMenu = [], coupons = [], pointsExpireInDays, challenge, levels } = d.data;
  const toWallet = (kind) => {
    if (!wallet[kind]) { toast('إضافة البطاقة إلى ' + (kind === 'apple' ? 'Apple Wallet' : 'Google Wallet') + ' ستتوفر قريباً. احفظ هذه الصفحة في الشاشة الرئيسية الآن.'); return; }
    window.location.href = '/api/public/wallet/' + kind + '/' + token;
  };
  const remaining = card.stampsRequired - card.stamps;
  return (
    <div className="public">
      {card.rewards > 0 && !moment && <Confetti />}
      {moment && <Moment key={moment.id} ev={moment} style={card.style} onDone={() => setMoment(null)} />}
      <div className="wrap">
        <div className="center" style={{ flexDirection: 'column', gap: 8 }}><Tilt><WalletPass merchant={merchant} style={card.style} design={design} card={card} width={380} side={side} branches={branches} link={window.location.href} qrSrc={'/api/public/card/' + token + '/qr.svg'} /></Tilt><FlipHint side={side} onClick={() => setSide(side === 'front' ? 'back' : 'front')} /></div>
        <div className="grid-2 keep2">
          <button className="btn btn-primary" onClick={() => toWallet('apple')}>أضف إلى Apple Wallet</button>
          <button className="btn btn-soft" onClick={() => toWallet('google')}>أضف إلى Google Wallet</button>
        </div>

        {feedbackAsk && <Rate token={token} ask={feedbackAsk} merchantName={merchant.name} onDone={d.reload} />}

        <section className={'tile ' + (card.rewards ? 'tile-butter reward-glow' : 'tile-mint')} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {card.rewards > 0 ? (
            <><span className="chip chip-sun" style={{ alignSelf: 'flex-start' }}><Icon name="gift" size={14} />مبروك!</span><h2>{card.rewardText}{card.rewards > 1 ? ' ×' + card.rewards : ''} جاهزة لك</h2><p>أظهر هذه البطاقة للكاشير في زيارتك القادمة.</p></>
          ) : (
            <><h2>باقي {remaining} {remaining === 1 ? 'طلّة' : remaining <= 10 ? 'طلّات' : 'طلّة'}</h2><p style={{ color: 'var(--ink-2)' }}>وتحصل على {card.rewardText}. أظهر رمز QR للكاشير في كل زيارة.</p></>
          )}
          <StampDots filled={card.rewards ? card.stampsRequired : card.stamps} total={card.stampsRequired} />
          <div className="row num" style={{ gap: 20, marginTop: 8, flexWrap: 'wrap' }}>
            <Stat v={n(card.points)} l={'نقطة · ' + omr(card.pointsValueOmr)} />
            <Stat v={card.tierName} l="مستواك" />
            {card.cashback > 0 && <Stat v={omr(card.cashback)} l="كاش باك" />}
          </div>
          {card.nextTier && <Progress card={card} />}
        </section>

        {coupons.length > 0 && (
          <section className="tile" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3>كوبوناتك</h3>
            {coupons.map((k) => (
              <div key={k.id} className="ticket">
                <div><b>{k.title}</b><div className="hint num">{Number(k.min_bill) > 0 ? 'لفاتورة فوق ' + omr(k.min_bill) + ' · ' : ''}{k.expires_at ? 'حتى ' + date(k.expires_at) : 'بدون تاريخ انتهاء'}</div></div>
                <span className="ticket-badge">{k.label}</span>
              </div>
            ))}
            <p className="hint">أظهر بطاقتك للكاشير ليستخدم الكوبون.</p>
          </section>
        )}

        {challenge && (
          <section className="tile tile-butter" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3>{challenge.won ? 'أكملت التحدّي!' : 'تحدّي الزيارات'}</h3>
            <p style={{ color: '#4A3A12' }}>{challenge.won ? 'حصلت على ' + challenge.bonus + ' ختم هدية. يتجدد التحدّي قريباً.' : 'زُر ' + challenge.visits + ' مرات خلال ' + challenge.days + ' يوماً واحصل على ' + challenge.bonus + (challenge.bonus === 1 ? ' ختم' : ' أختام') + ' هدية.'}</p>
            <div className="row" style={{ gap: 6 }}>{Array.from({ length: challenge.visits }, (_, i) => <span key={i} className={'ch-dot' + (i < challenge.done ? ' on' : '')} />)}<span className="hint num" style={{ marginInlineStart: 6 }}>{challenge.done}/{challenge.visits}</span></div>
          </section>
        )}

        {rewardsMenu.length > 0 && (
          <section className="tile" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3>استبدل نقاطك</h3>
            <div className="menu-row">
              {rewardsMenu.map((m) => {
                const pct = Math.min(100, Math.round((card.points / m.points) * 100));
                return (
                  <div key={m.id} className={'menu-item' + (pct >= 100 ? ' ready' : '')} style={{ cursor: 'default' }}>
                    <img src={'/stamps/' + m.icon + '.png'} alt="" /><b>{m.name}</b>
                    <span className="hint num">{pct >= 100 ? 'متاحة الآن' : 'باقي ' + n(m.points - card.points)}</span>
                    <span className="mini-bar"><i style={{ width: pct + '%' }} /></span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {pointsExpireInDays != null && (
          <p className="row" role="note" style={{ gap: 8, justifyContent: 'center', color: 'var(--bad)' }}><Icon name="alert" size={16} />{pointsExpireInDays === 0 ? 'نقاطك تنتهي اليوم' : 'نقاطك تنتهي بعد ' + pointsExpireInDays + ' يوماً'} إن لم تزر. زيارة واحدة تجددها.</p>
        )}

        {levels && levels.list.length > 1 && <Levels levels={levels} card={card} />}

        {referral && referral.stamps > 0 && <Invite referral={referral} merchantName={merchant.name} />}

        {birthdayStamps > 0 && !card.birthday && (
          <p className="hint row" style={{ gap: 8, justifyContent: 'center' }}><Icon name="cake" size={16} />أخبر الكاشير بتاريخ ميلادك لتحصل على {birthdayStamps} أختام هدية كل سنة.</p>
        )}

        <section className="tile">
          <h3 style={{ marginBottom: 6 }}>زياراتك</h3>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {history.map((t, i) => <li key={i} className="row num" style={{ justifyContent: 'space-between', padding: '9px 0', borderTop: '1px solid #EDF2F1' }}><span>{TX_LABEL[t.type] || t.type}{t.amount_omr ? ' · ' + omr(t.amount_omr) : ''}</span><span className="hint">{date(t.created_at)}</span></li>)}
          </ol>
        </section>
        <p className="hint" style={{ textAlign: 'center' }}>نصيحة: من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية» لتكون بطاقتك دائماً قريبة.</p>
        <div className="row hint" style={{ justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}><span className="row" style={{ gap: 8 }}><Logo size={22} />مدعوم من طلّة</span><LangSwitch /></div>
      </div>
    </div>
  );
}

const Stat = ({ v, l }) => <div><div className="display" style={{ fontWeight: 800, fontSize: 24, whiteSpace: 'nowrap' }}>{v}</div><div className="hint">{l}</div></div>;

function Levels({ levels, card }) {
  const fmt = (v) => countUnit(v, levels.unit);
  return (
    <section className="tile" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}><h3>المستويات</h3><span className="hint">تُحسب حسب {levels.label}</span></div>
      <ol className="ladder">
        {levels.list.map((t, i) => {
          const mine = t.key === card.tier;
          const passed = levels.list.findIndex((x) => x.key === card.tier) > i;
          return (
            <li key={t.key} className={mine ? 'mine' : passed ? 'passed' : ''}>
              <span className="lv num">{passed ? '✓' : i + 1}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><b>{t.name}</b>{mine && <span className="chip chip-sun">أنت هنا</span>}<span className="hint num">{i === 0 ? 'للجميع' : 'من ' + fmt(t.min)}</span></div>
                <div className="hint">{[t.multiplier > 1 ? 'نقاط ×' + t.multiplier : null, t.stampsRequired ? 'المكافأة كل ' + t.stampsRequired + ' أختام' : null, t.cashbackPct ? 'كاش باك ' + t.cashbackPct + '%' : null].filter(Boolean).join(' · ')}</div>
                {t.perk && <div style={{ fontSize: 14, marginTop: 2 }}>⭐ {t.perk}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Progress({ card }) {
  const pct = Math.max(4, card.nextTier.pct || 0);
  return (
    <div style={{ marginTop: 6 }}>
      <div className="row hint num" style={{ justifyContent: 'space-between' }}><span>باقي {leftText(card.nextTier)} لـ {card.nextTier.name}</span><span>{pct}%</span></div>
      <div style={{ height: 10, borderRadius: 5, background: 'rgba(255,255,255,.7)', marginTop: 6, overflow: 'hidden' }}><div style={{ width: pct + '%', height: '100%', borderRadius: 5, background: 'linear-gradient(90deg, var(--saffron), var(--teal))' }} /></div>
    </div>
  );
}

const LABELS = ['', 'سيئة', 'مقبولة', 'جيدة', 'رائعة', 'ممتازة'];

function Rate({ token, ask, merchantName, onDone }) {
  const toast = useToast();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const send = async () => {
    setBusy(true);
    try { await api.post('/api/public/card/' + token + '/feedback', { transactionId: ask.transactionId, rating: stars, comment: comment.trim() || null }); setSent(true); setTimeout(onDone, 2200); } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  if (sent) return <section className="tile tile-mint pop" role="status"><h3>شكراً لك!</h3><p className="muted">رأيك يصل لـ {merchantName} مباشرة.</p></section>;
  return (
    <section className="tile" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h3>كيف كانت زيارتك{ask.branchName ? ' في ' + ask.branchName : ''}؟</h3>
      <div className="row" role="radiogroup" aria-label="التقييم" style={{ gap: 4, justifyContent: 'flex-start' }}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} role="radio" aria-checked={stars === v} aria-label={v + ' من 5'} className={'star' + (stars >= v ? ' on' : '')} onClick={() => setStars(v)}><Icon name="star" size={36} stroke={1.6} /></button>
        ))}
        {stars > 0 && <span className="hint" style={{ marginInlineStart: 8 }}>{LABELS[stars]}</span>}
      </div>
      {stars > 0 && <>
        <label htmlFor="fc" className="sr">تعليقك</label>
        <textarea id="fc" className="input" rows={2} maxLength={400} placeholder={stars <= 3 ? 'ما الذي يمكن أن نحسّنه؟' : 'ما الذي أعجبك؟ (اختياري)'} value={comment} onChange={(e) => setComment(e.target.value)} style={{ height: 'auto', padding: 12 }} />
        <button className="btn btn-primary" disabled={busy} onClick={send}>أرسل التقييم</button>
      </>}
    </section>
  );
}

function Invite({ referral, merchantName }) {
  const toast = useToast();
  const gift = referral.stamps === 1 ? 'ختم' : referral.stamps + ' أختام';
  const text = 'جرّب ' + merchantName + '! انضم لبطاقة الولاء من هذا الرابط ونحصل كلنا على ' + gift + ' هدية: ' + referral.link;
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: merchantName, text }); return; } catch { /* closed */ } }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  };
  const copy = async () => { try { await navigator.clipboard.writeText(referral.link); toast('نُسخ الرابط'); } catch { toast(referral.link); } };
  return (
    <section className="tile tile-blush" style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 170 }}>
      <h3 style={{ maxWidth: 230 }}>ادعُ صديقاً واكسبا معاً</h3>
      <p style={{ color: '#5A231C', maxWidth: 240 }}>{gift} لك ولصديقك بعد أول زيارة له.{referral.paid > 0 ? ' كسبت من ' + referral.paid + ' أصدقاء حتى الآن.' : ''}</p>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button className="btn btn-primary btn-sm" onClick={share}><Icon name="wa" size={16} />أرسل الدعوة</button>
        <button className="btn btn-ghost btn-sm" onClick={copy}><Icon name="copy" size={16} />انسخ الرابط</button>
      </div>
      <img className="tile-3d" src="/img/members.png" alt="" style={{ left: 12, top: 12, width: 82 }} />
    </section>
  );
}

function Confetti() {
  const [on, setOn] = useState(true);
  useEffect(() => { const t = setTimeout(() => setOn(false), 4200); return () => clearTimeout(t); }, []);
  if (!on || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return null;
  const cols = ['#FFB627', '#0E7C7B', '#FF6B5B', '#CFEDE8', '#FFE6A8'];
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => (
        <i key={i} style={{ left: ((i * 37) % 100) + '%', background: cols[i % 5], animationDelay: ((i * 53) % 900) / 1000 + 's', animationDuration: 2.2 + ((i * 29) % 14) / 10 + 's', transform: 'rotate(' + i * 33 + 'deg)' }} />
      ))}
    </div>
  );
}

/** The moment a stamp lands: a metal medal presses onto the screen, then the news in one line. */
function Moment({ ev, style, onDone }) {
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    try { if (navigator.vibrate) navigator.vibrate(ev.kind === 'reward' ? [40, 60, 40, 60, 120] : [35]); } catch { /* no haptics */ }
    const t = setTimeout(onDone, ev.kind === 'reward' || ev.kind === 'level' ? 4200 : 2600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = (FINISHES[style.finish] || FINISHES.gold).medal;
  const icon = ev.kind === 'level' ? 'crown' : ev.kind === 'reward' ? 'gift' : style.stampIcon || 'star';
  const title = { stamp: ev.n > 1 ? '+' + ev.n + ' أختام' : '+1 ختم', reward: 'مبروك! مكافأتك جاهزة', level: 'ترقّيت إلى ' + ev.text, points: '+' + n(ev.n) + ' نقطة' }[ev.kind];
  const sub = { stamp: ev.left > 0 ? 'باقي ' + ev.left + ' وتحصل على مكافأتك' : 'اكتملت البطاقة!', reward: ev.text, level: 'مزايا جديدة بانتظارك', points: 'أُضيفت إلى رصيدك' }[ev.kind];
  return (
    <div className={'moment moment-' + ev.kind + (calm ? ' calm' : '')} role="status" aria-live="polite" onClick={onDone}>
      {(ev.kind === 'reward' || ev.kind === 'level') && <Confetti />}
      <div className="moment-card">
        <div className="moment-stamp"><span className="moment-ring" /><img src={'/stamps/medal/' + finish + '/' + icon + '.png'} alt="" onError={(e) => { e.currentTarget.src = '/stamps/medal/gold/star.png'; }} /></div>
        <b>{title}</b><span>{sub}</span>
      </div>
    </div>
  );
}
