import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { Field, Icon, Spinner, Switch, useToast } from '../../ui.jsx';
import { THEMES } from '../../themes.js';
import WalletPass, { stripSrc, FlipHint } from '../../components/WalletPass.jsx';
import { normalizeDesign, styleFor, PRESETS, STAMP_ICONS, PATTERNS, FRONT_FIELDS } from '../../../../shared/design.js';

const HOUSE_COLORS = [['teal', 'فيروزي', '#0E7C7B'], ['coral', 'مرجاني', '#E0533F'], ['blue', 'أزرق عُماني', '#2E6FB8']];
const LAYOUT_INFO = [
  ['story', 'قصة ثلاثية الأبعاد', 'صورة تتغيّر مع كل زيارة'],
  ['stamps', 'أختام', 'شبكة أختام بأيقونة تختارها'],
  ['banner', 'صورتك', 'صورة محلك مع شريط التقدّم']
];
const PRESET_NAMES = { teal: 'فيروزي', coral: 'مرجاني', sand: 'رملي', midnight: 'ليلي', gold: 'ذهبي', silver: 'فضي', rose: 'وردي', mint: 'نعناعي', plum: 'برقوقي', forest: 'أخضر' };
const ICON_NAMES = { cup: 'كوب', burger: 'برجر', juice: 'عصير', cake: 'كعكة', perfume: 'عطر', flower: 'وردة', dumbbell: 'دمبل', car: 'سيارة', gift: 'هدية', heart: 'قلب', star: 'نجمة', mascot: 'طلّة' };
const PATTERN_NAMES = { none: 'بدون', dots: 'نقاط', waves: 'أمواج', grid: 'مربعات', sparkle: 'نجوم' };
const FIELD_NAMES = { stamps: 'الأختام', points: 'النقاط', tier: 'الفئة', cashback: 'الكاش باك', name: 'اسم العضو', reward: 'المكافأة' };
const INFO_FIELDS = [['about', 'عن المحل', 'textarea', 'قهوة مختصة محمّصة في مسقط منذ 2019'], ['hours', 'ساعات العمل', 'textarea', 'السبت–الخميس 7ص–11م، الجمعة 4م–12ص'], ['phone', 'الهاتف', 'ltr', '+968 9123 4567'], ['whatsapp', 'واتساب', 'ltr', '+968 9123 4567'], ['website', 'الموقع', 'ltr', 'alwaha.om'], ['instagram', 'إنستغرام', 'ltr', '@alwaha.cafe'], ['terms', 'الشروط', 'textarea', 'المكافأة لا تُستبدل نقداً. صالحة في جميع الفروع.']];

/** Resize an image file in the browser, then upload it. */
async function uploadImage(file, kind) {
  const img = await new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
  const c = document.createElement('canvas');
  let w = img.naturalWidth, h = img.naturalHeight;
  if (kind === 'logo') { const s = Math.min(1, 600 / w, 300 / h); w = Math.round(w * s); h = Math.round(h * s); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); }
  else {
    c.width = 1125; c.height = 369; const ctx = c.getContext('2d');
    const s = Math.max(1125 / w, 369 / h); const dw = w * s, dh = h * s; ctx.drawImage(img, (1125 - dw) / 2, (369 - dh) / 2, dw, dh);
  }
  const dataUrl = kind === 'logo' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86);
  const r = await api.post('/api/console/assets', { kind, dataUrl });
  return r.asset.id;
}

function ImagePick({ label, hint, kind, value, onChange, wide }) {
  const toast = useToast();
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast('اختر صورة', 'err'); return; }
    setBusy(true);
    try { onChange(await uploadImage(f, kind)); toast('رُفعت الصورة'); } catch (x) { toast(x.message || 'تعذّر رفع الصورة', 'err'); } finally { setBusy(false); }
  };
  return (
    <div className="img-pick">
      <span className="label">{label}</span>
      <div className="row" style={{ gap: 10, alignItems: 'center' }}>
        <div className={'img-slot' + (wide ? ' wide' : '')}>{value ? <img src={'/api/public/asset/' + value} alt="" /> : <Icon name="plus" />}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => ref.current.click()}>{busy ? 'جارٍ الرفع…' : value ? 'غيّر الصورة' : 'ارفع صورة'}</button>
          {value && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>إزالة</button>}
        </div>
      </div>
      {hint && <span className="hint">{hint}</span>}
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
    </div>
  );
}

function ColorInput({ label, value, onChange, id }) {
  return (
    <label className="color-in" htmlFor={id}>
      <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      <span><span className="label" style={{ display: 'block' }}>{label}</span><span className="hint ltr">{value}</span></span>
    </label>
  );
}

export default function CardStudio() {
  const toast = useToast();
  const { merchant, program, reloadBase } = useConsole();
  const [p, setP] = useState(null);
  const [design, setDesign] = useState(null);
  const [info, setInfo] = useState({});
  const [tab, setTab] = useState('design');
  const [tierTab, setTierTab] = useState('regular');
  const [side, setSide] = useState('front');
  const [preview, setPreview] = useState(7);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!program || !merchant) return;
    setP({
      stampsRequired: program.stamps_required, rewardText: program.reward_text, pointsPerOmr: program.points_per_omr, redeemPoints: program.redeem_points,
      redeemValue: Number(program.redeem_value), cashbackPct: Number(program.cashback_pct), welcomeStamps: program.welcome_stamps, tiers: program.tiers,
      referralStamps: program.referral_stamps ?? 1, birthdayStamps: program.birthday_stamps ?? 2, feedbackEnabled: program.feedback_enabled ?? true,
      stampCooldownMin: program.stamp_cooldown_min ?? 0, dailyStampLimit: program.daily_stamp_limit ?? 0, pointsExpiryDays: program.points_expiry_days ?? 0,
      challenge: { active: false, visits: 3, days: 14, bonus: 1, ...(program.challenge || {}) }
    });
    setDesign(normalizeDesign(program.design, { theme: program.theme, color: program.color }));
    setInfo(merchant.info || {});
    setDirty(false);
  }, [program, merchant]);

  useEffect(() => {
    if (!playing || !p) return undefined;
    setPreview(0); let i = 0;
    const t = setInterval(() => { i += 1; setPreview(i); if (i >= p.stampsRequired) { clearInterval(t); setPlaying(false); } }, 480);
    return () => clearInterval(t);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const tiers = p ? p.tiers : [];
  const tierRow = tiers.find((t) => t.key === tierTab) || tiers[0];
  const required = p ? (tierRow && tierRow.stampsRequired ? Number(tierRow.stampsRequired) : p.stampsRequired) : 10;
  const style = useMemo(() => (design ? styleFor(design, tierTab) : null), [design, tierTab]);
  if (!p || !design || !merchant) return <Spinner />;

  const set = (k, v) => { setP((s) => ({ ...s, [k]: v })); setDirty(true); };
  const setTier = (i, k, v) => { setP((s) => ({ ...s, tiers: s.tiers.map((t, j) => (j === i ? { ...t, [k]: v } : t)) })); setDirty(true); };
  const editing = tierTab === 'regular' ? design.base : (design.tiers[tierTab] && design.tiers[tierTab].custom ? design.tiers[tierTab] : null);
  const setStyle = (patch) => {
    setDirty(true);
    setDesign((d) => (tierTab === 'regular' ? { ...d, base: { ...d.base, ...patch } } : { ...d, tiers: { ...d.tiers, [tierTab]: { ...styleFor(d, tierTab), ...(d.tiers[tierTab] || {}), custom: true, ...patch } } }));
  };
  const setCustom = (on) => { setDirty(true); setDesign((d) => ({ ...d, tiers: { ...d.tiers, [tierTab]: { ...(d.tiers[tierTab] || d.base), custom: on } } })); };
  const setD = (k, v) => { setDirty(true); setDesign((d) => ({ ...d, [k]: v })); };
  const toggleFront = (f) => { setDirty(true); setDesign((d) => { const has = d.front.includes(f); const front = has ? d.front.filter((x) => x !== f) : [...d.front, f].slice(-3); return { ...d, front: front.length ? front : d.front }; }); };

  const shown = Math.min(preview, required);
  const card = { name: 'أحمد البلوشي', code: 'A4471K', stamps: shown >= required ? 0 : shown, stampsRequired: required, rewards: shown >= required ? 1 : 0, stripIndex: shown >= required ? 10 : Math.min(9, Math.round((shown / required) * 10)), points: 230, cashback: 0.42, tierName: tierRow ? tierRow.name : 'عادي' };
  const cardMerchant = { name: merchant.name, logoLetter: merchant.logo_letter, logoColor: merchant.logo_color, logoUrl: design.logoAssetId ? '/api/public/asset/' + design.logoAssetId : null, logoText: design.logoText, info };

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/api/console/program', { ...p, design, tiers: p.tiers.map((t) => ({ ...t, minPoints: Number(t.minPoints), multiplier: Number(t.multiplier), stampsRequired: t.stampsRequired ? Number(t.stampsRequired) : null })) });
      await api.put('/api/console/merchant/info', info);
      toast('حُفظت البطاقة. تتحدّث بطاقات العملاء خلال دقيقة'); setDirty(false); reloadBase();
    } catch (x) { toast(x.message, 'err'); } finally { setSaving(false); }
  };

  return (
    <>
      <div className="page-head">
        <div><h1>مصمّم البطاقة</h1><p className="muted">شكل البطاقة لكل فئة، ومعلومات محلك، وقواعد المكافآت. أي تغيير يصل لكل البطاقات.</p></div>
        <button className="btn btn-primary btn-lg" onClick={save} disabled={saving || !dirty}>{saving ? 'جارٍ الحفظ…' : dirty ? 'احفظ التغييرات' : 'محفوظ'}</button>
      </div>
      <div className="seg studio-tabs" role="tablist" aria-label="أقسام المصمّم">
        {[['design', 'التصميم'], ['info', 'معلومات البطاقة'], ['rules', 'القواعد والمكافآت']].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <div className="bento" style={{ marginTop: 14 }}>
        <section className="tile span-7" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {tab === 'design' && <>
            <div>
              <h2>لكل فئة تصميمها</h2>
              <p className="muted" style={{ margin: '4px 0 10px' }}>العميل يرى تصميم فئته، ويتغيّر تلقائياً عند الترقية.</p>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                {tiers.map((t) => <button key={t.key} className={'tier-pill' + (tierTab === t.key ? ' on' : '')} onClick={() => setTierTab(t.key)} style={{ '--sw': styleFor(design, t.key).bg }}><span className="sw" />{t.name}</button>)}
              </div>
              {tierTab !== 'regular' && (
                <div className="row" style={{ justifyContent: 'space-between', marginTop: 12, background: 'var(--teal-xl)', borderRadius: 14, padding: '10px 14px' }}>
                  <span>تصميم خاص لفئة {tierRow && tierRow.name}</span>
                  <Switch checked={!!editing} onChange={setCustom} label={'تصميم خاص لفئة ' + (tierRow ? tierRow.name : '')} />
                </div>
              )}
            </div>
            {!editing ? <p className="muted">هذه الفئة تستخدم تصميم الفئة العادية. فعّل «تصميم خاص» لتغييره.</p> : <>
              <div>
                <h3 style={{ marginBottom: 10 }}>نوع البطاقة</h3>
                <div className="layout-grid">
                  {LAYOUT_INFO.map(([k, l, s]) => (
                    <button key={k} className="layout-pick" aria-pressed={editing.layout === k} onClick={() => setStyle({ layout: k })}>
                      <span className={'layout-thumb ' + k} aria-hidden="true">{k === 'story' ? <img src={stripSrc(editing.theme, editing.houseColor, 10)} alt="" /> : k === 'stamps' ? <span className="lt-dots">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < 3 ? 'on' : ''} />)}</span> : <Icon name="download" size={26} />}</span>
                      <b>{l}</b><span className="hint">{s}</span>
                    </button>
                  ))}
                </div>
              </div>
              {editing.layout === 'story' && <div>
                <h3 style={{ marginBottom: 10 }}>القصة</h3>
                <div className="theme-grid">
                  {THEMES.map((t) => <button key={t.id} className="theme-pick" onClick={() => setStyle({ theme: t.id })} aria-pressed={editing.theme === t.id}><img src={stripSrc(t.id, editing.houseColor, 10)} alt="" loading="lazy" /><b>{t.name}</b><span className="hint">{t.for}</span></button>)}
                </div>
                {editing.theme === 'house' && <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>{HOUSE_COLORS.map(([id, l, hex]) => <button key={id} onClick={() => setStyle({ houseColor: id })} aria-pressed={editing.houseColor === id} className="btn btn-sm" style={{ background: '#fff', border: editing.houseColor === id ? '2.5px solid var(--ink)' : '1.5px solid var(--line)' }}><span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 8, background: hex }} />{l}</button>)}</div>}
              </div>}
              {editing.layout === 'stamps' && <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <h3 style={{ marginBottom: 10 }}>أيقونة الختم</h3>
                  <div className="icon-grid">{STAMP_ICONS.map((ic) => <button key={ic} className="icon-pick" aria-pressed={editing.stampIcon === ic} onClick={() => setStyle({ stampIcon: ic })} title={ICON_NAMES[ic]}><img src={'/stamps/' + ic + '.png'} alt="" /><span>{ICON_NAMES[ic]}</span></button>)}</div>
                  <p className="hint" style={{ marginTop: 6 }}>آخر ختم يظهر دائماً كهدية.</p>
                </div>
                <div>
                  <span className="label">النقش</span>
                  <div className="row" style={{ marginTop: 6, flexWrap: 'wrap' }}>{PATTERNS.map((pt) => <button key={pt} className="chip-btn" aria-pressed={editing.pattern === pt} onClick={() => setStyle({ pattern: pt })}>{PATTERN_NAMES[pt]}</button>)}</div>
                </div>
                <div className="grid-3">
                  <ColorInput id="sb1" label="خلفية الأختام" value={editing.stampBg} onChange={(v) => setStyle({ stampBg: v })} />
                  <ColorInput id="sb2" label="تدرّج إلى" value={editing.stampBg2} onChange={(v) => setStyle({ stampBg2: v })} />
                  <ColorInput id="sl" label="لون الختم" value={editing.slot} onChange={(v) => setStyle({ slot: v })} />
                </div>
                <ImagePick label="صورة خلف الأختام (اختياري)" hint="تظهر خلف الأختام بتعتيم خفيف" kind="stamp_bg" wide value={editing.stampImageAssetId} onChange={(v) => setStyle({ stampImageAssetId: v })} />
              </div>}
              {editing.layout === 'banner' && <ImagePick label="صورة البطاقة" hint="صورة أفقية لمحلك أو منتجك. نقصّها تلقائياً على مقاس البطاقة، ونضيف فوقها شريط التقدّم." kind="banner" wide value={editing.bannerAssetId} onChange={(v) => setStyle({ bannerAssetId: v })} />}
              <div>
                <h3 style={{ marginBottom: 10 }}>ألوان البطاقة</h3>
                <div className="preset-row">{Object.entries(PRESETS).map(([k, v]) => <button key={k} className="preset" onClick={() => setStyle({ bg: v.bg, fg: v.fg, label: v.label, stampBg: v.stampBg, stampBg2: v.stampBg2, slot: v.slot })} title={PRESET_NAMES[k]} aria-label={PRESET_NAMES[k]}><span style={{ background: v.bg }}><i style={{ background: v.label }} /><i style={{ background: v.stampBg }} /></span><small>{PRESET_NAMES[k]}</small></button>)}</div>
                <div className="grid-3" style={{ marginTop: 12 }}>
                  <ColorInput id="cbg" label="الخلفية" value={editing.bg} onChange={(v) => setStyle({ bg: v })} />
                  <ColorInput id="cfg" label="النص" value={editing.fg} onChange={(v) => setStyle({ fg: v })} />
                  <ColorInput id="clb" label="العناوين" value={editing.label} onChange={(v) => setStyle({ label: v })} />
                </div>
              </div>
            </>}
            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h3>شعار المحل</h3>
              <div className="grid-2">
                <ImagePick label="الشعار" hint="PNG بخلفية شفافة أفضل. يظهر أعلى البطاقة وفي الأيقونة." kind="logo" value={design.logoAssetId} onChange={(v) => setD('logoAssetId', v)} />
                <Field label="الاسم على البطاقة" id="lt" hint="اتركه فارغاً لاستخدام اسم المحل"><input id="lt" className="input" maxLength={30} value={design.logoText} placeholder={merchant.name} onChange={(e) => setD('logoText', e.target.value)} /></Field>
              </div>
            </div>
          </>}

          {tab === 'info' && <>
            <div>
              <h2>وجه البطاقة</h2>
              <p className="muted" style={{ margin: '4px 0 10px' }}>اختر حتى 3 معلومات تظهر تحت الصورة.</p>
              <div className="row" style={{ flexWrap: 'wrap' }}>{FRONT_FIELDS.filter((f) => f !== 'name').map((f) => <button key={f} className="chip-btn" aria-pressed={design.front.includes(f)} onClick={() => toggleFront(f)}>{design.front.includes(f) && <Icon name="check" size={14} />}{FIELD_NAMES[f]}</button>)}</div>
              <div className="row" style={{ justifyContent: 'space-between', marginTop: 12 }}><span>اسم العضو على البطاقة</span><Switch checked={design.showName} onChange={(v) => setD('showName', v)} label="اسم العضو" /></div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2>خلف البطاقة</h2>
              <p className="muted">تظهر في Apple Wallet عند الضغط على (…)، وفي صفحة البطاقة. عناوين الفروع تُضاف تلقائياً.</p>
              <div className="grid-2">
                {INFO_FIELDS.map(([k, l, kind, ph]) => (
                  <Field key={k} label={l} id={'i_' + k}>
                    {kind === 'textarea'
                      ? <textarea id={'i_' + k} className="input" rows={2} maxLength={k === 'terms' ? 500 : 300} placeholder={ph} value={info[k] || ''} onChange={(e) => { setInfo({ ...info, [k]: e.target.value }); setDirty(true); }} style={{ height: 'auto', padding: 12 }} />
                      : <input id={'i_' + k} className="input ltr" placeholder={ph} value={info[k] || ''} onChange={(e) => { setInfo({ ...info, [k]: e.target.value }); setDirty(true); }} />}
                  </Field>
                ))}
              </div>
            </div>
          </>}

          {tab === 'rules' && <>
            <div className="grid-2">
              <Field label="عدد الأختام للمكافأة" id="sr" hint="للفئة العادية. الفئات الأعلى تحدد عددها أدناه."><select id="sr" className="select" value={p.stampsRequired} onChange={(e) => set('stampsRequired', Number(e.target.value))}>{[4, 5, 6, 8, 10, 12].map((v) => <option key={v} value={v}>{v} أختام</option>)}</select></Field>
              <Field label="المكافأة" id="rt"><input id="rt" className="input" value={p.rewardText} onChange={(e) => set('rewardText', e.target.value)} /></Field>
            </div>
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
            <div>
              <h3 style={{ marginBottom: 6 }}>الفئات</h3>
              <p className="hint" style={{ marginBottom: 10 }}>الترقية تلقائية على نفس البطاقة عند الوصول للنقاط المطلوبة.</p>
              <div className="table-wrap"><table className="tbl" style={{ minWidth: 520 }}>
                <thead><tr><th>الفئة</th><th>من نقطة</th><th>مضاعف النقاط</th><th>أختام المكافأة</th></tr></thead>
                <tbody>{p.tiers.map((t, i) => (
                  <tr key={t.key}>
                    <td><input className="input" style={{ height: 40 }} aria-label="اسم الفئة" value={t.name} onChange={(e) => setTier(i, 'name', e.target.value)} /></td>
                    <td><input className="input ltr num" style={{ height: 40 }} aria-label="من نقطة" type="number" min="0" disabled={i === 0} value={t.minPoints} onChange={(e) => setTier(i, 'minPoints', e.target.value)} /></td>
                    <td><input className="input ltr num" style={{ height: 40 }} aria-label="المضاعف" type="number" step="0.5" min="1" max="5" value={t.multiplier} onChange={(e) => setTier(i, 'multiplier', e.target.value)} /></td>
                    <td><input className="input ltr num" style={{ height: 40 }} aria-label="أختام المكافأة" type="number" min="4" max="20" placeholder={String(p.stampsRequired)} value={t.stampsRequired ?? ''} onChange={(e) => setTier(i, 'stampsRequired', e.target.value === '' ? null : e.target.value)} /></td>
                  </tr>))}
                </tbody>
              </table></div>
            </div>
          </>}
        </section>

        <section className="tile tile-mint span-5 studio-preview">
          <div className="row" style={{ justifyContent: 'space-between', alignSelf: 'stretch' }}><h2>هكذا يراها العميل</h2><span className="chip">{tierRow ? tierRow.name : ''}</span></div>
          <WalletPass merchant={cardMerchant} style={style} design={design} card={card} width={330} side={side} branches={[]} />
          <FlipHint side={side} onClick={() => setSide(side === 'front' ? 'back' : 'front')} />
          <div style={{ alignSelf: 'stretch' }}>
            <label htmlFor="pv" className="label">جرّب التقدّم: {shown} من {required}</label>
            <input id="pv" type="range" min="0" max={required} value={shown} onChange={(e) => { setPlaying(false); setPreview(Number(e.target.value)); }} style={{ width: '100%', accentColor: '#0E7C7B' }} />
          </div>
          <button className="btn btn-soft btn-sm" style={{ alignSelf: 'stretch' }} onClick={() => { setSide('front'); setPlaying(true); }} disabled={playing}><Icon name="sparkle" size={16} />{playing ? 'القصة تعمل…' : 'شغّل البطاقة من البداية'}</button>
        </section>
      </div>
    </>
  );
}
