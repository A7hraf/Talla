import { Field, Icon } from '../../../ui.jsx';

export const METRICS = [
  ['points', 'النقاط المكتسبة', 'نقطة', 'كلما صرف أكثر كسب نقاطاً أكثر وترقّى أسرع'],
  ['visits', 'عدد الزيارات', 'زيارة', 'يكافئ من يزور كثيراً مهما كان مبلغ فاتورته'],
  ['spend', 'المبلغ المصروف', 'ر.ع', 'الترقية حسب مجموع ما صرفه بالريال'],
  ['cards', 'البطاقات المكتملة', 'بطاقة', 'كل مرة يكمل الأختام ويحصل على المكافأة']
];
const SUGGEST = { points: [0, 500, 2000, 5000, 10000, 20000, 40000, 80000], visits: [0, 10, 25, 50, 100, 200, 400, 800], spend: [0, 50, 150, 400, 1000, 2500, 5000, 10000], cards: [0, 2, 5, 10, 20, 40, 80, 150] };
const NAMES = ['عادي', 'فضي', 'ذهبي', 'بلاتيني', 'ماسي', 'نخبة', 'أسطوري', 'ملكي'];

export default function LevelsTab({ p, set, levelCounts }) {
  const metric = METRICS.find((m) => m[0] === p.tierMetric) || METRICS[0];
  const tiers = p.tiers;
  const setTier = (i, patch) => set('tiers', tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const add = () => {
    if (tiers.length >= 8) return;
    const i = tiers.length;
    const last = Number(tiers[i - 1].minPoints) || 0;
    const sug = SUGGEST[metric[0]][i];
    const key = 'lvl_' + Array.from({ length: 4 }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
    set('tiers', [...tiers, { key, name: NAMES[i] || 'مستوى ' + (i + 1), minPoints: sug > last ? sug : last * 2 || 10, multiplier: Math.min(5, 1 + i * 0.5), stampsRequired: null, cashbackPct: null, perk: '' }]);
  };
  const setMetric = (m) => {
    // Swap thresholds to sensible values for the new unit, keeping the number of levels.
    set('tierMetric', m);
    set('tiers', tiers.map((t, i) => ({ ...t, minPoints: i === 0 ? 0 : SUGGEST[m][i] ?? (SUGGEST[m][7] * (i - 6)) })));
  };
  return (
    <>
      <div>
        <h2>كيف يترقّى العميل؟</h2>
        <p className="muted" style={{ marginTop: 4 }}>اختر ما يُحسب للترقية. الترقية تلقائية على نفس البطاقة، ويتغيّر تصميمها إن أعطيت المستوى تصميماً خاصاً.</p>
        <div className="metric-grid" style={{ marginTop: 12 }}>
          {METRICS.map(([k, l, u, d]) => (
            <button key={k} type="button" className="metric-pick" aria-pressed={p.tierMetric === k} onClick={() => setMetric(k)}>
              <b>{l}</b><span className="hint">{d}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>المستويات ({tiers.length})</h2>
          <button type="button" className="btn btn-soft btn-sm" disabled={tiers.length >= 8} onClick={add}><Icon name="plus" size={16} />أضف مستوى</button>
        </div>
        <p className="hint" style={{ margin: '4px 0 12px' }}>من مستوى واحد إلى 8. المستوى الأول يبدأ من 0 ولا يُحذف. عند الحفظ نعيد حساب مستوى كل عميل.</p>
        <div className="level-ladder">
          {tiers.map((t, i) => (
            <div key={t.key} className="level-card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="row" style={{ gap: 8 }}><span className="level-no num">{i + 1}</span><input className="input" style={{ height: 40, maxWidth: 180, fontWeight: 600 }} aria-label="اسم المستوى" value={t.name} maxLength={20} onChange={(e) => setTier(i, { name: e.target.value })} /></span>
                <span className="row" style={{ gap: 8 }}>
                  {levelCounts && <span className="hint num">{levelCounts[t.key] || 0} عميل</span>}
                  {i > 0 && <button type="button" className="icon-btn sm" aria-label={'احذف ' + t.name} onClick={() => set('tiers', tiers.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>}
                </span>
              </div>
              <div className="grid-4" style={{ marginTop: 10 }}>
                <Field label={'يبدأ من (' + metric[2] + ')'} id={'lm' + i}><input id={'lm' + i} className="input ltr num" type="number" min="0" step={metric[0] === 'spend' ? 0.5 : 1} disabled={i === 0} value={t.minPoints} onChange={(e) => setTier(i, { minPoints: e.target.value })} /></Field>
                <Field label="مضاعف النقاط" id={'lx' + i}><input id={'lx' + i} className="input ltr num" type="number" step="0.25" min="1" max="5" value={t.multiplier} onChange={(e) => setTier(i, { multiplier: e.target.value })} /></Field>
                <Field label="أختام المكافأة" id={'ls' + i}><input id={'ls' + i} className="input ltr num" type="number" min="4" max="20" placeholder={String(p.stampsRequired)} value={t.stampsRequired ?? ''} onChange={(e) => setTier(i, { stampsRequired: e.target.value === '' ? null : e.target.value })} /></Field>
                <Field label="كاش باك %" id={'lc' + i}><input id={'lc' + i} className="input ltr num" type="number" step="0.5" min="0" max="50" placeholder={String(p.cashbackPct)} value={t.cashbackPct ?? ''} onChange={(e) => setTier(i, { cashbackPct: e.target.value === '' ? null : e.target.value })} /></Field>
              </div>
              <Field label="ميزة المستوى (تظهر للعميل والكاشير)" id={'lp' + i}><input id={'lp' + i} className="input" maxLength={80} placeholder={i === 0 ? 'مثلاً: ختم ترحيب' : 'مثلاً: مشروب مجاني يوم ميلادك، أولوية في الطلب'} value={t.perk || ''} onChange={(e) => setTier(i, { perk: e.target.value })} /></Field>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
