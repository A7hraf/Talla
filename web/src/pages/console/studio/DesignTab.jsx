import { Field, Icon, Switch } from '../../../ui.jsx';
import { THEMES } from '../../../themes.js';
import { Strip } from '../../../components/WalletPass.jsx';
import { useMemo } from 'react';
import { PRESETS, STAMP_ICONS, STAMP_STYLES, SLOT_SHAPES, PATTERNS, TEMPLATES, normalizeDesign, styleFor, shapePath, PRO_STYLES, CLAY_ICONS, LINE_ICONS, FONTS, FONT_KEYS, fontFamily,
  MATERIALS, MATERIAL_KEYS, materialDoc, FINISHES, FINISH_KEYS, FRAMES } from '../../../../../shared/design.js';
import { ImagePick, StoryUploader, ColorInput, Chips } from './parts.jsx';

const HOUSE_COLORS = [['teal', 'فيروزي', '#0E7C7B'], ['coral', 'مرجاني', '#E0533F'], ['blue', 'أزرق عُماني', '#2E6FB8']];
const LAYOUT_INFO = [['story', 'قصة ثلاثية الأبعاد', 'صورة تتغيّر مع كل زيارة'], ['stamps', 'أختام', 'شبكة أختام بشكل وأيقونة تختارها'], ['banner', 'صورتك', 'صورة محلك مع شريط التقدّم']];
const PRESET_NAMES = { teal: 'فيروزي', coral: 'مرجاني', sand: 'رملي', midnight: 'ليلي', gold: 'ذهبي', silver: 'فضي', rose: 'وردي', mint: 'نعناعي', plum: 'برقوقي', forest: 'أخضر', paper: 'ورقي', ocean: 'بحري' };
export const ICON_NAMES = { cup: 'كوب', karak: 'كرك', dallah: 'دلّة', bean: 'بن', dates: 'تمر', burger: 'برجر', pizza: 'بيتزا', juice: 'عصير', icecream: 'آيس كريم', donut: 'دونات', croissant: 'كرواسون', cookie: 'كوكيز', cake: 'كعكة', perfume: 'عطر', incense: 'مبخرة', flower: 'وردة', scissors: 'مقص', shirt: 'قميص', dumbbell: 'دمبل', car: 'سيارة', paw: 'مخلب', bag: 'تسوّق', gift: 'هدية', heart: 'قلب', star: 'نجمة', crown: 'تاج', diamond: 'ماسة', mascot: 'طلّة',
  mug: 'كوب كبير', bubbletea: 'شاي فقاعات', milk: 'حليب', bread: 'خبز', chef: 'مطبخ', fish: 'سمك', meat: 'لحم', cherry: 'كرز', apple: 'تفاح', leaf: 'ورقة', flame: 'شواء', brush: 'فرشاة', massage: 'مساج',
  needle: 'خياطة', hanger: 'علّاقة', wash: 'غسالة', bike: 'دراجة', fuel: 'وقود', tool: 'صيانة', book: 'كتاب', music: 'موسيقى', camera: 'تصوير', beach: 'شاطئ', store: 'متجر', sparkle: 'لمعة', moon: 'هلال', feather: 'ريشة' };
const MAT_THUMB_STYLE = { bg: '#1B1F24', bg2: '#2A3038', fg: '#fff', label: '#C9D1DA', accent: '#C9A55A', stampBg2: '#2A3038' };
function MaterialThumb({ k, style }) {
  const info = MATERIALS[k];
  const html = useMemo(() => (info.photo ? null : materialDoc({ ...style, material: k }, 300, 190, { u: 'mt' + k })), [k, style, info.photo]);
  if (info.photo) return <span className="mat-thumb" style={{ backgroundImage: 'url(/materials/' + k + '.jpg)', backgroundColor: info.suggest.bg }} />;
  return <span className="mat-thumb" dangerouslySetInnerHTML={{ __html: html.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ') }} />;
}
function IconThumb({ ic, pro }) {
  if (!pro && CLAY_ICONS.includes(ic)) return <img src={'/stamps/' + ic + '.png'} alt="" loading="lazy" />;
  return <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: LINE_ICONS[ic] || '' }} />;
}
const GROUPS = [['premium', 'فاخرة'], ['heritage', 'هوية عُمانية'], ['classic', 'كلاسيكية'], ['playful', 'مرحة ثلاثية الأبعاد']];
const FRAME_NAMES = { none: 'بدون', hairline: 'خط رفيع', double: 'خط مزدوج', corners: 'زوايا', stitch: 'خياطة' };
const PATTERN_NAMES = { none: 'بدون', dots: 'نقاط', islamic: 'نقش إسلامي', waves: 'أمواج', grid: 'مربعات', diamonds: 'معيّنات', sparkle: 'نجوم' };
const STYLE_NAMES = { medal: 'ميدالية معدنية 3D', foil: 'رقائق معدنية', emboss: 'نقش بارز', seal: 'ختم شمعي', minimal: 'بسيط', logo: 'شعارك', '3d': 'مرح ثلاثي الأبعاد', ink: 'ختم حبر', coin: 'عملة كرتونية', flat: 'مسطّح' };
const SHAPE_NAMES = { circle: 'دائرة', rounded: 'مربع', hexagon: 'مسدّس', badge: 'شارة', star: 'نجمة', heart: 'قلب' };
const BASE = normalizeDesign({}).base;
const SAMPLE = { stamps: 6, stampsRequired: 10, rewards: 0, stripIndex: 6 };

export default function DesignTab({ design, tiers, tierTab, setTierTab, editing, setStyle, setCustom, setD, merchant }) {
  const tierRow = tiers.find((t) => t.key === tierTab) || tiers[0];
  const logoUrl = design.logoAssetId ? '/api/public/asset/' + design.logoAssetId : null;
  return (
    <>
      <div>
        <h2>لكل مستوى تصميمه</h2>
        <p className="muted" style={{ margin: '4px 0 10px' }}>العميل يرى تصميم مستواه، ويتغيّر تلقائياً عند الترقية.</p>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {tiers.map((t) => <button key={t.key} className={'tier-pill' + (tierTab === t.key ? ' on' : '')} onClick={() => setTierTab(t.key)} style={{ '--sw': styleFor(design, t.key).bg }}><span className="sw" />{t.name}</button>)}
        </div>
        {tierTab !== 'regular' && (
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 12, background: 'var(--teal-xl)', borderRadius: 14, padding: '10px 14px' }}>
            <span>تصميم خاص لمستوى {tierRow && tierRow.name}</span>
            <Switch checked={!!editing} onChange={setCustom} label={'تصميم خاص لمستوى ' + (tierRow ? tierRow.name : '')} />
          </div>
        )}
      </div>
      {!editing ? <p className="muted">هذا المستوى يستخدم تصميم المستوى الأول. فعّل «تصميم خاص» لتغييره.</p> : <>
        <div>
          <h3 style={{ marginBottom: 4 }}>قوالب جاهزة</h3>
          <p className="hint" style={{ marginBottom: 10 }}>اضغط قالباً لتطبيقه بالكامل، ثم عدّل ما تريد.</p>
          {GROUPS.map(([g, gl]) => (
            <div key={g} style={{ marginBottom: 12 }}>
              <span className="label">{gl}</span>
              <div className="tpl-grid" style={{ marginTop: 6 }}>
                {TEMPLATES.filter((t) => t.group === g).map((t) => {
                  const st = { ...BASE, ...t.style };
                  return (
                    <button key={t.id} type="button" className="tpl" onClick={() => setStyle({ ...BASE, ...t.style, bannerAssetId: editing.bannerAssetId, stampImageAssetId: null, stampIconAssetId: editing.stampIconAssetId, rewardIconAssetId: editing.rewardIconAssetId, storyAssetIds: editing.storyAssetIds })} title={t.name}>
                      <span className="tpl-card" style={{ background: st.bg }}><Strip style={st} card={SAMPLE} radius={8} logo={logoUrl || '/stamps/mascot.png'} /></span>
                      <span style={{ fontFamily: fontFamily(st.font) }}>{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="mat-sec">
          <h3 style={{ marginBottom: 4 }}>الخامة والخط</h3>
          <p className="hint" style={{ marginBottom: 10 }}>خامة البطاقة كلها، والتشطيب المعدني للأختام والإطار، ونوع الخط.</p>
          <span className="label">الخامة</span>
          <div className="mat-grid">
            {MATERIAL_KEYS.filter((k) => !MATERIALS[k].hidden || editing.material === k).map((k) => (
              <button key={k} type="button" className="mat-pick" aria-pressed={editing.material === k} onClick={() => setStyle(MATERIALS[k].suggest && editing.material !== k ? { material: k, ...MATERIALS[k].suggest, stampBg: MATERIALS[k].suggest.bg, stampBg2: MATERIALS[k].suggest.bg } : { material: k })}>
                <MaterialThumb k={k} style={{ ...MAT_THUMB_STYLE, bg: editing.bg, bg2: editing.bg2 || editing.stampBg2, accent: editing.accent, label: editing.label }} /><span>{MATERIALS[k].name}{MATERIALS[k].photo ? ' ✦' : ''}</span>
              </button>
            ))}
          </div>
          <p className="hint">✦ صور ثلاثية الأبعاد بإضاءة استوديو. عند اختيارها نقترح ألواناً تناسبها.</p>
          {MATERIALS[editing.material] && MATERIALS[editing.material].photo && (
            <label className="rng" style={{ maxWidth: 320 }}><span className="label">تعتيم الصورة لوضوح النص <b className="num">{Math.round(editing.dim * 100)}%</b></span>
              <input type="range" min="0" max="0.6" step="0.02" value={editing.dim} onChange={(e) => setStyle({ dim: Number(e.target.value) })} /></label>
          )}
          <span className="label" style={{ marginTop: 12, display: 'block' }}>التشطيب المعدني</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            {FINISH_KEYS.map((f) => { const st = FINISHES[f].stops; return (
              <button key={f} type="button" className="fin-pick" aria-pressed={editing.finish === f} onClick={() => setStyle({ finish: f })}>
                <span style={{ background: f === 'onyx' ? `linear-gradient(135deg, #111 0 45%, ${st[1]} 45% 55%, #111 55%)` : `linear-gradient(135deg, ${st[0]}, ${st[1]} 40%, ${st[2]} 65%, ${st[3]})` }} />{FINISHES[f].name}
              </button>); })}
          </div>
          <div className="grid-3" style={{ marginTop: 12 }}>
            <ColorInput id="acc" label="اللون المعدني للنصوص والخطوط" value={editing.accent} onChange={(v) => setStyle({ accent: v })} />
            <ColorInput id="bg2" label="تدرّج الخلفية إلى" value={editing.bg2 || editing.stampBg2} onChange={(v) => setStyle({ bg2: v })} />
            <label className="rng"><span className="label">استدارة الزوايا <b className="num">{editing.radius}</b></span><input type="range" min="0" max="32" step="1" value={editing.radius} onChange={(e) => setStyle({ radius: Number(e.target.value) })} /></label>
          </div>
          <div style={{ marginTop: 12 }}><span className="label">الإطار</span><div style={{ marginTop: 6 }}><Chips options={FRAMES} value={editing.frame} onChange={(v) => setStyle({ frame: v })} names={FRAME_NAMES} /></div></div>
          <span className="label" style={{ marginTop: 14, display: 'block' }}>الخط</span>
          <div className="font-grid">
            {FONT_KEYS.map((k) => (
              <button key={k} type="button" className="font-pick" aria-pressed={editing.font === k} onClick={() => setStyle({ font: k })}>
                <b style={{ fontFamily: fontFamily(k) }}>{k === 'playfair' ? 'Member · 2026' : 'عضوية ذهبية ٢٠٢٦'}</b><span className="hint">{FONTS[k].name} · {FONTS[k].kind}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3 style={{ marginBottom: 10 }}>نوع البطاقة</h3>
          <div className="layout-grid">
            {LAYOUT_INFO.map(([k, l, s]) => (
              <button key={k} className="layout-pick" aria-pressed={editing.layout === k} onClick={() => setStyle({ layout: k })}>
                <span className={'layout-thumb ' + k} aria-hidden="true">{k === 'story' ? <img src={'/strips/' + (editing.theme === 'house' ? 'house-' + editing.houseColor : editing.theme === 'custom' ? 'cups' : editing.theme) + '/10.jpg'} alt="" /> : k === 'stamps' ? <span className="lt-dots">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < 3 ? 'on' : ''} />)}</span> : <Icon name="download" size={26} />}</span>
                <b>{l}</b><span className="hint">{s}</span>
              </button>
            ))}
          </div>
        </div>
        {editing.layout === 'story' && <div>
          <h3 style={{ marginBottom: 10 }}>القصة</h3>
          <div className="theme-grid">
            {THEMES.map((t) => (
              <button key={t.id} className="theme-pick" onClick={() => setStyle({ theme: t.id })} aria-pressed={editing.theme === t.id}>
                {t.id === 'custom' ? <span className="custom-thumb"><Icon name="plus" size={26} /></span> : <img src={'/strips/' + (t.id === 'house' ? 'house-' + editing.houseColor : t.id) + '/10.jpg'} alt="" loading="lazy" />}
                <b>{t.name}</b><span className="hint">{t.for}</span>
              </button>
            ))}
          </div>
          {editing.theme === 'house' && <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>{HOUSE_COLORS.map(([id, l, hex]) => <button key={id} onClick={() => setStyle({ houseColor: id })} aria-pressed={editing.houseColor === id} className="btn btn-sm" style={{ background: '#fff', border: editing.houseColor === id ? '2.5px solid var(--ink)' : '1.5px solid var(--line)' }}><span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 8, background: hex }} />{l}</button>)}</div>}
          {editing.theme === 'custom' && <div style={{ marginTop: 12 }}><StoryUploader value={editing.storyAssetIds || []} onChange={(v) => setStyle({ storyAssetIds: v })} /></div>}
        </div>}
        {editing.layout === 'stamps' && <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div><span className="label">شكل الختم: احترافي</span><div style={{ marginTop: 6 }}><Chips options={STAMP_STYLES.filter((x) => PRO_STYLES.has(x) || x === 'logo')} value={editing.stampStyle} onChange={(v) => setStyle({ stampStyle: v })} names={STYLE_NAMES} /></div>
            <span className="label" style={{ marginTop: 10, display: 'block' }}>مرح</span><div style={{ marginTop: 6 }}><Chips options={STAMP_STYLES.filter((x) => !PRO_STYLES.has(x) && x !== 'logo')} value={editing.stampStyle} onChange={(v) => setStyle({ stampStyle: v })} names={STYLE_NAMES} /></div>
            {editing.stampStyle === 'logo' && !design.logoAssetId && <p className="hint" style={{ color: 'var(--bad)', marginTop: 6 }}>ارفع شعار المحل في الأسفل ليظهر كختم.</p>}</div>
          <div><span className="label">شكل الخانة</span>
            <div className="row" style={{ flexWrap: 'wrap', marginTop: 6 }}>{SLOT_SHAPES.map((sh) => (
              <button key={sh} type="button" className="shape-pick" aria-pressed={editing.slotShape === sh} onClick={() => setStyle({ slotShape: sh })} title={SHAPE_NAMES[sh]}>
                <svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><path d={shapePath(sh, 20, 20, 16)} fill="currentColor" /></svg><span>{SHAPE_NAMES[sh]}</span>
              </button>))}
            </div>
          </div>
          {editing.stampStyle !== 'logo' && <div>
            <span className="label">أيقونة الختم ({(PRO_STYLES.has(editing.stampStyle) ? STAMP_ICONS : CLAY_ICONS).length} شكلاً)</span>
            <div className="icon-grid" style={{ marginTop: 6 }}>
              {(PRO_STYLES.has(editing.stampStyle) ? STAMP_ICONS : CLAY_ICONS).map((ic) => <button key={ic} className="icon-pick" aria-pressed={!editing.stampIconAssetId && editing.stampIcon === ic} onClick={() => setStyle({ stampIcon: ic, stampIconAssetId: null })} title={ICON_NAMES[ic] || ic}><IconThumb ic={ic} pro={PRO_STYLES.has(editing.stampStyle)} /><span>{ICON_NAMES[ic] || ic}</span></button>)}
            </div>
          </div>}
          <div className="grid-2">
            <ImagePick label="ختمك الخاص (اختياري)" hint="PNG بخلفية شفافة، مثل منتجك أو رسمتك ثلاثية الأبعاد" kind="stamp" square value={editing.stampIconAssetId} onChange={(v) => setStyle({ stampIconAssetId: v })} />
            <ImagePick label="ختم المكافأة (آخر خانة)" hint="الافتراضي صندوق هدية" kind="stamp" square value={editing.rewardIconAssetId} onChange={(v) => setStyle({ rewardIconAssetId: v })} />
          </div>
          <div><span className="label">النقش</span><div style={{ marginTop: 6 }}><Chips options={PATTERNS} value={editing.pattern} onChange={(v) => setStyle({ pattern: v })} names={PATTERN_NAMES} /></div></div>
          <div className="grid-3">
            <ColorInput id="sb1" label="خلفية الأختام" value={editing.stampBg} onChange={(v) => setStyle({ stampBg: v })} />
            <ColorInput id="sb2" label="تدرّج إلى" value={editing.stampBg2} onChange={(v) => setStyle({ stampBg2: v })} />
            <ColorInput id="sl" label={editing.stampStyle === 'ink' ? 'لون الحبر' : 'لون الختم'} value={editing.slot} onChange={(v) => setStyle({ slot: v })} />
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
          <ImagePick label="الشعار" hint="PNG بخلفية شفافة أفضل. يظهر أعلى البطاقة وفي الأيقونة، ويمكن استخدامه كختم." kind="logo" value={design.logoAssetId} onChange={(v) => setD('logoAssetId', v)} />
          <Field label="الاسم على البطاقة" id="lt" hint="اتركه فارغاً لاستخدام اسم المحل"><input id="lt" className="input" maxLength={30} value={design.logoText} placeholder={merchant.name} onChange={(e) => setD('logoText', e.target.value)} /></Field>
        </div>
      </div>
    </>
  );
}
