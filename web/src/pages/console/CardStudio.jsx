import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { Field, Icon, Spinner, Switch, useToast } from '../../ui.jsx';
import WalletPass, { FlipHint } from '../../components/WalletPass.jsx';
import { normalizeDesign, styleFor } from '../../../../shared/design.js';
import DesignTab from './studio/DesignTab.jsx';
import FieldsTab from './studio/FieldsTab.jsx';
import LevelsTab, { METRICS } from './studio/LevelsTab.jsx';
import LayoutEditor from './studio/LayoutEditor.jsx';

const toNum = (v, d = null) => (v === '' || v == null ? d : Number(v));

export default function CardStudio() {
  const toast = useToast();
  const { merchant, program, reloadBase } = useConsole();
  const [p, setP] = useState(null);
  const [design, setDesign] = useState(null);
  const [info, setInfoState] = useState({});
  const [tab, setTab] = useState('design');
  const [tierTab, setTierTab] = useState('regular');
  const [side, setSide] = useState('front');
  const [preview, setPreview] = useState(7);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [levelCounts, setLevelCounts] = useState(null);

  useEffect(() => {
    if (!program || !merchant) return;
    setP({
      stampsRequired: program.stamps_required, rewardText: program.reward_text, pointsPerOmr: program.points_per_omr, redeemPoints: program.redeem_points,
      redeemValue: Number(program.redeem_value), cashbackPct: Number(program.cashback_pct), welcomeStamps: program.welcome_stamps,
      tiers: program.tiers.map((t) => ({ cashbackPct: null, perk: '', ...t })), tierMetric: program.tier_metric || 'points', rewardCostOmr: Number(program.reward_cost_omr ?? 0.5),
      referralStamps: program.referral_stamps ?? 1, birthdayStamps: program.birthday_stamps ?? 2, feedbackEnabled: program.feedback_enabled ?? true,
      stampCooldownMin: program.stamp_cooldown_min ?? 0, dailyStampLimit: program.daily_stamp_limit ?? 0, pointsExpiryDays: program.points_expiry_days ?? 0,
      challenge: { active: false, visits: 3, days: 14, bonus: 1, ...(program.challenge || {}) }
    });
    setDesign(normalizeDesign(program.design, { theme: program.theme, color: program.color }));
    setInfoState(merchant.info || {});
    setDirty(false);
  }, [program, merchant]);

  useEffect(() => { api.get('/api/console/dashboard?days=30').then((d) => setLevelCounts(Object.fromEntries((d.tiers || []).map((t) => [t.key, t.n])))).catch(() => {}); }, []);

  useEffect(() => {
    if (!playing || !p) return undefined;
    setPreview(0); let i = 0;
    const t = setInterval(() => { i += 1; setPreview(i); if (i >= 20) { clearInterval(t); setPlaying(false); } }, 480);
    return () => clearInterval(t);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const tiers = p ? [...p.tiers].sort((a, b) => Number(a.minPoints) - Number(b.minPoints)) : [];
  const tierIdx = Math.max(0, tiers.findIndex((t) => t.key === tierTab));
  const tierRow = tiers[tierIdx] || tiers[0];
  const required = p ? (tierRow && tierRow.stampsRequired ? Number(tierRow.stampsRequired) : p.stampsRequired) : 10;
  const style = useMemo(() => (design ? styleFor(design, tierTab) : null), [design, tierTab]);
  if (!p || !design || !merchant) return <Spinner />;

  const set = (k, v) => { setP((s) => ({ ...s, [k]: v })); setDirty(true); };
  const editing = tierTab === 'regular' ? design.base : (design.tiers[tierTab] && design.tiers[tierTab].custom ? design.tiers[tierTab] : null);
  const setStyle = (patch) => {
    setDirty(true);
    setDesign((d) => (tierTab === 'regular' ? { ...d, base: { ...d.base, ...patch } } : { ...d, tiers: { ...d.tiers, [tierTab]: { ...styleFor(d, tierTab), ...(d.tiers[tierTab] || {}), custom: true, ...patch } } }));
  };
  const setCustom = (on) => { setDirty(true); setDesign((d) => ({ ...d, tiers: { ...d.tiers, [tierTab]: { ...(d.tiers[tierTab] || d.base), custom: on } } })); };
  const setD = (k, v) => { setDirty(true); setDesign((d) => ({ ...d, [k]: v })); };
  const setFields = (fields) => { setDirty(true); setDesign((d) => ({ ...d, fields })); };
  const setCanvas = (canvas) => { setDirty(true); setDesign((d) => ({ ...d, canvas })); };
  const setInfo = (v) => { setDirty(true); setInfoState(v); };

  const metric = METRICS.find((m) => m[0] === p.tierMetric) || METRICS[0];
  const next = tiers[tierIdx + 1];
  const shown = preview % (required + 1);
  const card = {
    name: 'أحمد البلوشي', code: 'A4471K', stamps: shown >= required ? 0 : shown, stampsRequired: required, rewards: shown >= required ? 1 : 0,
    stripIndex: shown >= required ? 10 : Math.min(9, Math.round((shown / required) * 10)), points: 230, pointsValueOmr: 1, cashback: 0.42, visits: 14, cardsCompleted: 2,
    joinedAt: '2026-03-01', tierName: tierRow ? tierRow.name : '', level: tierIdx + 1, levels: tiers.length, perk: tierRow && tierRow.perk ? tierRow.perk : null,
    nextTier: next ? { name: next.name, unit: metric[2], remaining: Math.max(1, Math.round((Number(next.minPoints) - Number(tierRow.minPoints)) * 0.3 * (metric[0] === 'spend' ? 1000 : 1)) / (metric[0] === 'spend' ? 1000 : 1)), pct: 70 } : null
  };
  const cardMerchant = { name: merchant.name, logoLetter: merchant.logo_letter, logoColor: merchant.logo_color, logoUrl: design.logoAssetId ? '/api/public/asset/' + design.logoAssetId : null, logoText: design.logoText, info };

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...p, design, tiers: tiers.map((t) => ({ key: t.key, name: t.name.trim() || 'مستوى', minPoints: Number(t.minPoints) || 0, multiplier: Number(t.multiplier) || 1, stampsRequired: toNum(t.stampsRequired), cashbackPct: toNum(t.cashbackPct), perk: (t.perk || '').trim() || null })) };
      const r = await api.put('/api/console/program', body);
      await api.put('/api/console/merchant/info', info);
      toast(r.moved ? 'حُفظت. انتقل ' + r.moved + ' عميل إلى مستوى جديد' : 'حُفظت البطاقة. تتحدّث بطاقات العملاء خلال دقيقة');
      setDirty(false); reloadBase();
    } catch (x) { toast(x.message, 'err'); } finally { setSaving(false); }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>مصمّم البطاقة</h1><p className="muted">شكل البطاقة لكل مستوى، وما يظهر عليها، وطريقة الترقية، وقواعد المكافآت.</p></div>
        <button className="btn btn-primary btn-lg" onClick={save} disabled={saving || !dirty}>{saving ? 'جارٍ الحفظ…' : dirty ? 'احفظ التغييرات' : 'محفوظ'}</button>
      </div>
      <div className="seg studio-tabs" role="tablist" aria-label="أقسام المصمّم">
        {[['design', 'التصميم'], ['layout', 'التخطيط الحر'], ['fields', 'حقول المحفظة'], ['levels', 'المستويات'], ['rules', 'القواعد والمكافآت']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => { setTab(k); if (k === 'fields') setSide('front'); }}>{l}</button>)}
      </div>
      {tab === 'layout' && (
        <section className="tile" style={{ marginTop: 14 }}>
          <LayoutEditor design={design} setCanvas={setCanvas} style={style} card={card} merchant={cardMerchant} tiers={tiers} tierTab={tierTab} setTierTab={setTierTab} />
        </section>
      )}
      {tab !== 'layout' && <div className="bento" style={{ marginTop: 14 }}>
        <section className="tile span-7" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {tab === 'design' && <DesignTab design={design} tiers={tiers} tierTab={tierTab} setTierTab={setTierTab} editing={editing} setStyle={setStyle} setCustom={setCustom} setD={setD} merchant={merchant} />}
          {tab === 'fields' && <FieldsTab design={design} setFields={setFields} info={info} setInfo={setInfo} />}
          {tab === 'levels' && <LevelsTab p={{ ...p, tiers }} set={set} levelCounts={levelCounts} />}
          {tab === 'rules' && <>
            <div className="grid-2">
              <Field label="عدد الأختام للمكافأة" id="sr" hint="للمستوى الأول. يمكن تغييره لكل مستوى في «المستويات»."><select id="sr" className="select" value={p.stampsRequired} onChange={(e) => set('stampsRequired', Number(e.target.value))}>{[4, 5, 6, 8, 10, 12].map((v) => <option key={v} value={v}>{v} أختام</option>)}</select></Field>
              <Field label="المكافأة" id="rt"><input id="rt" className="input" value={p.rewardText} onChange={(e) => set('rewardText', e.target.value)} /></Field>
            </div>
            <Field label="تكلفة المكافأة عليك (ر.ع)" id="rco" hint="كم تكلّفك المكافأة فعلاً (مثلاً تكلفة كوب القهوة). نستخدمها لحساب عائد البرنامج في التقارير."><input id="rco" className="input ltr num" type="number" step="0.05" min="0" value={p.rewardCostOmr} onChange={(e) => set('rewardCostOmr', e.target.value)} style={{ maxWidth: 200 }} /></Field>
            <div className="grid-3">
              <Field label="نقاط لكل ريال" id="ppo"><input id="ppo" className="input ltr num" type="number" min="0" value={p.pointsPerOmr} onChange={(e) => set('pointsPerOmr', e.target.value)} /></Field>
              <Field label="كل … نقطة" id="rp"><input id="rp" className="input ltr num" type="number" min="1" value={p.redeemPoints} onChange={(e) => set('redeemPoints', e.target.value)} /></Field>
              <Field label="تساوي (ر.ع)" id="rv"><input id="rv" className="input ltr num" type="number" step="0.001" min="0.001" value={p.redeemValue} onChange={(e) => set('redeemValue', e.target.value)} /></Field>
            </div>
            <div className="grid-2">
              <Field label="كاش باك %" id="cb" hint="0 لإيقافه"><input id="cb" className="input ltr num" type="number" step="0.5" min="0" max="50" value={p.cashbackPct} onChange={(e) => set('cashbackPct', e.target.value)} /></Field>
              <Field label="أختام ترحيب عند الانضمام" id="ws"><select id="ws" className="select" value={p.welcomeStamps} onChange={(e) => set('welcomeStamps', Number(e.target.value))}>{[0, 1, 2].map((v) => <option key={v} value={v}>{v}</option>)}</select></Field>
            </div>
            <div>
              <h3 style={{ marginBottom: 6 }}>نموّ تلقائي</h3>
              <div className="grid-3">
                <div className="growth-box"><Icon name="share" /><Field label="ادعُ صديقاً" id="rs" hint="أختام للعميل وصديقه، بعد أول زيارة للصديق"><select id="rs" className="select" value={p.referralStamps} onChange={(e) => set('referralStamps', Number(e.target.value))}>{[0, 1, 2, 3].map((v) => <option key={v} value={v}>{v === 0 ? 'متوقف' : v + ' ختم'}</option>)}</select></Field></div>
                <div className="growth-box"><Icon name="cake" /><Field label="هدية عيد الميلاد" id="bs" hint="في زيارة خلال أسبوع من يوم ميلاده"><select id="bs" className="select" value={p.birthdayStamps} onChange={(e) => set('birthdayStamps', Number(e.target.value))}>{[0, 1, 2, 3, 5].map((v) => <option key={v} value={v}>{v === 0 ? 'متوقف' : v + ' أختام'}</option>)}</select></Field></div>
                <div className="growth-box"><Icon name="star" /><span className="label">تقييم الزيارة</span><div className="row" style={{ justifyContent: 'space-between' }}><span className="hint">يسأل العميل عن رأيه بعد كل زيارة</span><Switch checked={p.feedbackEnabled} onChange={(v) => set('feedbackEnabled', v)} label="تقييم الزيارة" /></div></div>
              </div>
            </div>
            <div>
              <h3 style={{ marginBottom: 6 }}>تحدّي الزيارات</h3>
              <div className="growth-box" style={{ gap: 12 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><span style={{ color: 'var(--ink)' }}>زُر <b className="num">{p.challenge.visits}</b> مرات خلال <b className="num">{p.challenge.days}</b> يوماً واحصل على <b className="num">{p.challenge.bonus}</b> ختم هدية</span><Switch checked={p.challenge.active} onChange={(v) => set('challenge', { ...p.challenge, active: v })} label="تحدّي الزيارات" /></div>
                {p.challenge.active && <div className="grid-3">
                  <Field label="عدد الزيارات" id="chv"><input id="chv" className="input ltr num" type="number" min="2" max="20" value={p.challenge.visits} onChange={(e) => set('challenge', { ...p.challenge, visits: Number(e.target.value) })} /></Field>
                  <Field label="خلال (أيام)" id="chd"><input id="chd" className="input ltr num" type="number" min="1" max="90" value={p.challenge.days} onChange={(e) => set('challenge', { ...p.challenge, days: Number(e.target.value) })} /></Field>
                  <Field label="الهدية (أختام)" id="chb"><input id="chb" className="input ltr num" type="number" min="1" max="5" value={p.challenge.bonus} onChange={(e) => set('challenge', { ...p.challenge, bonus: Number(e.target.value) })} /></Field>
                </div>}
              </div>
            </div>
            <div>
              <h3 style={{ marginBottom: 6 }}>الحماية والصلاحية</h3>
              <div className="grid-3">
                <Field label="وقت بين ختمين" id="cool" hint="يمنع ختمين متتاليين لنفس العميل"><select id="cool" className="select" value={p.stampCooldownMin} onChange={(e) => set('stampCooldownMin', Number(e.target.value))}>{[[0, 'بدون'], [10, '10 دقائق'], [30, '30 دقيقة'], [60, 'ساعة'], [180, '3 ساعات'], [720, '12 ساعة']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
                <Field label="أقصى أختام في اليوم" id="dl" hint="لكل عميل"><select id="dl" className="select" value={p.dailyStampLimit} onChange={(e) => set('dailyStampLimit', Number(e.target.value))}>{[[0, 'بدون حد'], [1, '1'], [2, '2'], [3, '3'], [5, '5']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
                <Field label="انتهاء النقاط" id="exp" hint="تُصفّر نقاط من لم يزر خلال المدة، مع تنبيه في بطاقته قبلها بشهر"><select id="exp" className="select" value={p.pointsExpiryDays} onChange={(e) => set('pointsExpiryDays', Number(e.target.value))}>{[[0, 'لا تنتهي'], [90, '3 أشهر بدون زيارة'], [180, '6 أشهر بدون زيارة'], [365, 'سنة بدون زيارة']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              </div>
            </div>
          </>}
        </section>

        <section className="tile tile-mint span-5 studio-preview">
          <div className="row" style={{ justifyContent: 'space-between', alignSelf: 'stretch' }}><h2>هكذا يراها العميل</h2>
            <select className="select" style={{ height: 38, width: 'auto' }} aria-label="معاينة مستوى" value={tierTab} onChange={(e) => setTierTab(e.target.value)}>{tiers.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}</select>
          </div>
          <WalletPass merchant={cardMerchant} style={style} design={design} card={card} width={330} side={side} branches={[{ name: 'الفرع الرئيسي', address: 'مسقط' }]} link={window.location.origin + '/c/…'} />
          <FlipHint side={side} onClick={() => setSide(side === 'front' ? 'back' : 'front')} />
          <div style={{ alignSelf: 'stretch' }}>
            <label htmlFor="pv" className="label">جرّب التقدّم: {Math.min(shown, required)} من {required}</label>
            <input id="pv" type="range" min="0" max={required} value={Math.min(shown, required)} onChange={(e) => { setPlaying(false); setPreview(Number(e.target.value)); }} style={{ width: '100%', accentColor: '#0E7C7B' }} />
          </div>
          <button className="btn btn-soft btn-sm" style={{ alignSelf: 'stretch' }} onClick={() => { setSide('front'); setPlaying(true); }} disabled={playing}><Icon name="sparkle" size={16} />{playing ? 'القصة تعمل…' : 'شغّل البطاقة من البداية'}</button>
        </section>
      </div>}
    </>
  );
}
