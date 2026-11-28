import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useConsole } from './Layout.jsx';
import { Field, Icon, Spinner, Switch, useToast } from '../../ui.jsx';
import { THEMES } from '../../themes.js';
import WalletPass, { stripSrc } from '../../components/WalletPass.jsx';

const COLORS = [['teal', 'فيروزي', '#0E7C7B'], ['coral', 'مرجاني', '#E0533F'], ['blue', 'أزرق عُماني', '#2E6FB8']];

export default function CardStudio() {
  const toast = useToast();
  const { merchant, program, reloadBase } = useConsole();
  const [p, setP] = useState(null);
  const [preview, setPreview] = useState(7);
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || !p) return undefined;
    setPreview(0);
    let i = 0;
    const t = setInterval(() => { i += 1; setPreview(i); if (i >= p.stampsRequired) { clearInterval(t); setPlaying(false); } }, 520);
    return () => clearInterval(t);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (program) setP({
      theme: program.theme, color: program.color, stampsRequired: program.stamps_required, rewardText: program.reward_text,
      pointsPerOmr: program.points_per_omr, redeemPoints: program.redeem_points, redeemValue: Number(program.redeem_value),
      cashbackPct: Number(program.cashback_pct), welcomeStamps: program.welcome_stamps, tiers: program.tiers,
      referralStamps: program.referral_stamps ?? 1, birthdayStamps: program.birthday_stamps ?? 2, feedbackEnabled: program.feedback_enabled ?? true
    });
  }, [program]);
  if (!p || !merchant) return <Spinner />;
  const set = (k, v) => setP((s) => ({ ...s, [k]: v }));
  const setTier = (i, k, v) => setP((s) => ({ ...s, tiers: s.tiers.map((t, j) => (j === i ? { ...t, [k]: v } : t)) }));
  const stamps = Math.min(preview, p.stampsRequired);
  const card = { name: 'أحمد البلوشي', code: 'A4471K', stamps: stamps >= p.stampsRequired ? 0 : stamps, stampsRequired: p.stampsRequired, rewards: stamps >= p.stampsRequired ? 1 : 0, stripIndex: stamps >= p.stampsRequired ? 10 : Math.min(9, Math.round((stamps / p.stampsRequired) * 10)), points: 230, tierName: 'عادي' };
  const save = async () => {
    setSaving(true);
    try {
      await api.put('/api/console/program', { ...p, tiers: p.tiers.map((t) => ({ ...t, minPoints: Number(t.minPoints), multiplier: Number(t.multiplier), stampsRequired: t.stampsRequired ? Number(t.stampsRequired) : null })) });
      toast('حُفظت البطاقة. تتحدّث بطاقات العملاء خلال دقيقة'); reloadBase();
    } catch (x) { toast(x.message, 'err'); } finally { setSaving(false); }
  };
  return (
    <>
      <div className="page-head">
        <div><h1>البطاقة والبرنامج</h1><p className="muted">صمّم قصة البطاقة وقواعد المكافآت. أي تغيير يصل لكل البطاقات في المحافظ.</p></div>
        <button className="btn btn-primary btn-lg" onClick={save} disabled={saving}>{saving ? 'جارٍ الحفظ…' : 'احفظ التغييرات'}</button>
      </div>
      <div className="bento">
        <section className="tile span-7" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <h2>قصة البطاقة</h2>
            <p className="muted" style={{ marginBottom: 12 }}>كل زيارة تقدّم القصة خطوة، وآخر خطوة هي المكافأة.</p>
            <div className="theme-grid">
              {THEMES.map((t) => (
                <button key={t.id} className="theme-pick" onClick={() => set('theme', t.id)} aria-pressed={p.theme === t.id}>
                  <img src={stripSrc(t.id, p.color, 10)} alt="" loading="lazy" />
                  <b>{t.name}</b><span className="hint">{t.for}</span>
                </button>
              ))}
            </div>
            <p className="hint" style={{ marginTop: 8 }}>{(THEMES.find((t) => t.id === p.theme) || THEMES[0]).story}.</p>
          </div>
          {p.theme === 'house' && (
            <div>
              <span className="label">لون الأبواب والنوافذ</span>
              <div className="row" style={{ marginTop: 8 }}>
                {COLORS.map(([id, l, hex]) => <button key={id} onClick={() => set('color', id)} aria-pressed={p.color === id} className="btn btn-sm" style={{ background: '#fff', border: p.color === id ? '2.5px solid var(--ink)' : '1.5px solid var(--line)' }}><span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 8, background: hex }} />{l}</button>)}
              </div>
            </div>
          )}
          <div className="grid-2">
            <Field label="عدد الأختام للمكافأة" id="sr" hint="للفئة العادية. الفئات الأعلى تحدد عددها أدناه."><select id="sr" className="select" value={p.stampsRequired} onChange={(e) => set('stampsRequired', Number(e.target.value))}>{[6, 8, 10, 12].map((v) => <option key={v} value={v}>{v} أختام</option>)}</select></Field>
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
            <p className="hint" style={{ marginBottom: 10 }}>هدايا تعمل وحدها عند الكاشير، بدون أي خطوة من الموظف.</p>
            <div className="grid-3">
              <div className="growth-box"><Icon name="share" /><Field label="ادعُ صديقاً" id="rs" hint="أختام للعميل وصديقه، تُمنح بعد أول زيارة للصديق"><select id="rs" className="select" value={p.referralStamps} onChange={(e) => set('referralStamps', Number(e.target.value))}>{[0, 1, 2, 3].map((v) => <option key={v} value={v}>{v === 0 ? 'متوقف' : v + ' ختم'}</option>)}</select></Field></div>
              <div className="growth-box"><Icon name="cake" /><Field label="هدية عيد الميلاد" id="bs" hint="تُضاف في زيارة خلال أسبوع من يوم ميلاده، مرة في السنة"><select id="bs" className="select" value={p.birthdayStamps} onChange={(e) => set('birthdayStamps', Number(e.target.value))}>{[0, 1, 2, 3, 5].map((v) => <option key={v} value={v}>{v === 0 ? 'متوقف' : v + ' أختام'}</option>)}</select></Field></div>
              <div className="growth-box"><Icon name="star" /><span className="label">تقييم الزيارة</span><div className="row" style={{ justifyContent: 'space-between' }}><span className="hint">يسأل العميل في بطاقته عن رأيه بعد كل زيارة</span><Switch checked={p.feedbackEnabled} onChange={(v) => set('feedbackEnabled', v)} label="تقييم الزيارة" /></div></div>
            </div>
          </div>
          <div>
            <h3 style={{ marginBottom: 6 }}>الفئات</h3>
            <p className="hint" style={{ marginBottom: 10 }}>الترقية تلقائية على نفس البطاقة عند الوصول للنقاط المطلوبة، ولا يحتاج العميل لبطاقة جديدة.</p>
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
        </section>
        <section className="tile tile-mint span-5" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, alignSelf: 'start', position: 'sticky', top: 20 }}>
          <h2 style={{ alignSelf: 'stretch' }}>هكذا يراها العميل</h2>
          <WalletPass merchant={{ name: merchant.name, logoLetter: merchant.logo_letter, logoColor: merchant.logo_color }} theme={p.theme} color={p.color} card={card} width={330} />
          <div style={{ alignSelf: 'stretch' }}>
            <label htmlFor="pv" className="label">جرّب التقدّم: {Math.min(preview, p.stampsRequired)} من {p.stampsRequired}</label>
            <input id="pv" type="range" min="0" max={p.stampsRequired} value={Math.min(preview, p.stampsRequired)} onChange={(e) => { setPlaying(false); setPreview(Number(e.target.value)); }} style={{ width: '100%', accentColor: '#0E7C7B' }} />
          </div>
          <button className="btn btn-soft btn-sm" style={{ alignSelf: 'stretch' }} onClick={() => setPlaying(true)} disabled={playing}><Icon name="sparkle" size={16} />{playing ? 'القصة تعمل…' : 'شغّل القصة من البداية'}</button>
          <p className="hint" style={{ alignSelf: 'stretch' }}>مثال: فاتورة 5 ر.ع تكسب {Math.floor(5 * (Number(p.pointsPerOmr) || 0))} نقطة، وكل {p.redeemPoints} نقطة = {Number(p.redeemValue).toFixed(3)} ر.ع.</p>
        </section>
      </div>
    </>
  );
}
