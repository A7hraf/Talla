import { useMemo } from 'react';
import { stripSvg, storySrc, fieldRow, fontFamily, materialDoc, frameSvg, FINISHES, FIELD_DEFS, countUnit } from '../../../shared/design.js';
import { CANVAS_SHAPES, BOX_STYLES } from '../../../shared/canvas.js';

let seq = 0;
const LTR = new Set(['website', 'instagram', 'phone', 'whatsapp', 'link', 'code']);

export function colorOf(v, st) {
  if (v === 'white') return '#FFFFFF';
  if (v === 'black') return '#000000';
  return { fg: st.fg, label: st.label, accent: st.accent || '#C9A55A', bg: st.bg, bg2: st.bg2 || st.stampBg2 }[v] || v || st.fg;
}
export function rgba(hex, a) {
  const h = (hex || '#000000').replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
  return `rgba(${r},${g},${b},${a})`;
}
const foilCss = (finish, angle = 135) => { const s = (FINISHES[finish] || FINISHES.gold).stops; return `linear-gradient(${angle}deg, ${s[0]} 0%, ${s[1]} 38%, ${s[2]} 62%, ${s[3]} 100%)`; };

export function boxCss(el, st) {
  const c = colorOf(el.boxColor, st), r = el.radius + 'cqw';
  switch (el.box) {
    case 'soft': return { background: rgba(c, 0.08), borderRadius: r };
    case 'glass': return { background: rgba(c, 0.1), border: '1px solid ' + rgba(c, 0.24), borderRadius: r, backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.14)' };
    case 'solid': return { background: c, borderRadius: r };
    case 'outline': return { border: 'max(1px, .3cqw) solid ' + c, borderRadius: r };
    case 'pill': return { background: c, borderRadius: '999px' };
    case 'foil': return { borderRadius: r, background: rgba(c, 0.04) };
    default: return {};
  }
}

function FoilBorder({ finish, radius }) {
  return <span aria-hidden="true" style={{ position: 'absolute', inset: 0, padding: 1.2, borderRadius: radius, background: foilCss(finish), pointerEvents: 'none',
    WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)', WebkitMaskComposite: 'xor', mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)' }} />;
}

function Chip({ finish }) {
  const id = useMemo(() => 'ch' + (++seq), []);
  const s = (FINISHES[finish] || FINISHES.gold).stops;
  return (
    <svg viewBox="0 0 50 38" width="100%" height="100%" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={s[0]} /><stop offset=".45" stopColor={s[1]} /><stop offset=".7" stopColor={s[2]} /><stop offset="1" stopColor={s[3]} /></linearGradient></defs>
      <rect x="1" y="1" width="48" height="36" rx="6" fill={`url(#${id})`} />
      <path d="M1 13h14M1 25h14M35 13h14M35 25h14M15 1v36M35 1v36M15 19h20" stroke="#000" strokeOpacity=".28" strokeWidth="1.1" fill="none" />
      <rect x="19" y="9" width="12" height="20" rx="3" fill="none" stroke="#000" strokeOpacity=".22" />
    </svg>
  );
}

function Ornament({ variant, color }) {
  switch (variant) {
    case 'star8': {
      let d = ''; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 19 : 46; d += (i ? 'L' : 'M') + (50 + r * Math.cos(a)).toFixed(1) + ' ' + (50 + r * Math.sin(a)).toFixed(1); }
      return <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><path d={d + 'Z'} fill="none" stroke={color} strokeWidth="2.5" /><circle cx="50" cy="50" r="9" fill="none" stroke={color} strokeWidth="2" /></svg>;
    }
    case 'crest': return <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="none" stroke={color} strokeWidth="2" /><circle cx="50" cy="50" r="40" fill="none" stroke={color} strokeWidth="1" strokeDasharray="2 3" /></svg>;
    case 'corners': return <svg viewBox="0 0 100 40" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true"><path d="M2 14V2h14M84 2h14v12M2 26v12h14M84 38h14V26" fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" /></svg>;
    case 'dots': return <svg viewBox="0 0 100 10" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">{[10, 30, 50, 70, 90].map((x) => <circle key={x} cx={x} cy="5" r={x === 50 ? 2.6 : 1.6} fill={color} />)}</svg>;
    default: return <svg viewBox="0 0 200 12" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6H86M114 6H200" stroke={color} strokeWidth="1" vectorEffect="non-scaling-stroke" /><path d="M100 0L106 6L100 12L94 6Z" fill={color} /></svg>;
  }
}

function PlaceholderQr() {
  let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  let d = '';
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) { const f = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16); if (!f && r() > 0.52) d += `M${x} ${y}h1v1h-1z`; }
  for (const [x, y] of [[0, 0], [18, 0], [0, 18]]) d += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  return <svg width="100%" height="100%" viewBox="0 0 25 25" shapeRendering="crispEdges" aria-hidden="true"><path d={d} fill="#10312F" fillRule="evenodd" /></svg>;
}

/** Text style for an element. */
export function textCss(el, st) {
  return { fontFamily: fontFamily(el.font || st.font), fontSize: el.size + 'cqw', fontWeight: el.weight, color: colorOf(el.color, st), textAlign: el.align, letterSpacing: el.track ? el.track + 'em' : undefined, lineHeight: 1.3 };
}

function Stamps({ el, st, card, logo }) {
  const svg = useMemo(() => {
    if (st.layout === 'story') return null;
    const W = Math.round(el.w * 12), H = Math.max(40, Math.round(el.h * 12));
    return stripSvg(st, { stamps: card.stamps, required: card.stampsRequired, rewards: card.rewards }, { W, H, transparent: el.bare, logo, uid: 'cv' + (++seq) });
  }, [st, el.w, el.h, el.bare, card.stamps, card.stampsRequired, card.rewards, logo]);
  if (st.layout === 'story') {
    const src = storySrc(st, card.stripIndex ?? 0);
    return src ? <img src={src} alt={card.stamps + ' من ' + card.stampsRequired} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', borderRadius: el.radius + 'cqw' }} /> : null;
  }
  return <div role="img" aria-label={(card.rewards ? card.stampsRequired : card.stamps) + ' من ' + card.stampsRequired} style={{ width: '100%', height: '100%', lineHeight: 0, borderRadius: el.radius + 'cqw', overflow: 'hidden' }}
    dangerouslySetInnerHTML={{ __html: svg.replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block" ') }} />;
}

/** Content of one element. `edit` shows placeholders for empty fields so the shop can still see and move them. */
export function ElementBody({ el, st, card, merchant, ctx, qrSrc, edit }) {
  const T = textCss(el, st);
  const labelCss = { fontSize: el.size * 0.62 + 'cqw', color: colorOf(el.labelColor, st), fontWeight: 400, letterSpacing: 0, lineHeight: 1.25, marginBottom: '.25cqw' };
  switch (el.type) {
    case 'field': {
      const row = fieldRow(el.field, card, ctx) || (edit ? { label: (ctx.labels[el.field] || el.field), value: '—' } : null);
      if (!row) return null;
      return (
        <div style={{ ...T, width: '100%', minWidth: 0 }}>
          {el.label && <div style={{ ...labelCss, textAlign: el.align }}>{el.labelText || row.label}</div>}
          <div dir={LTR.has(el.field) ? 'ltr' : undefined} style={{ whiteSpace: 'pre-wrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: el.align, wordBreak: 'break-word' }}>{row.value}</div>
        </div>
      );
    }
    case 'list': {
      const rows = el.fields.map((f) => fieldRow(f, card, ctx) || (edit ? { id: f, label: ctx.labels[f] || f, value: '—' } : null)).filter(Boolean);
      return (
        <div style={{ ...T, width: '100%', height: '100%', overflow: 'hidden', padding: '2cqw 3cqw' }}>
          {rows.map((r, i) => (
            <div key={r.id || i} style={{ padding: '1.4cqw 0', borderTop: i ? '1px solid ' + rgba(colorOf(el.color, st), 0.14) : 'none' }}>
              {el.label && <div style={{ ...labelCss, textAlign: el.align }}>{r.label}</div>}
              <div dir={LTR.has(r.id) ? 'ltr' : undefined} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', textAlign: el.align }}>{r.value}</div>
            </div>
          ))}
        </div>
      );
    }
    case 'text': return <div style={{ ...T, width: '100%', whiteSpace: 'pre-wrap' }}>{el.text}</div>;
    case 'title': return <div style={{ ...T, width: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{merchant.logoText || merchant.name}</div>;
    case 'level': return <div style={{ ...T, width: '100%', whiteSpace: 'nowrap', overflow: 'hidden' }}>{card.tierName || 'عادي'}</div>;
    case 'logo': {
      const j = el.align === 'center' ? 'center' : el.align === 'left' ? 'flex-start' : 'flex-end';
      return merchant.logoUrl
        ? <img src={merchant.logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: el.align === 'left' ? 'left center' : el.align === 'center' ? 'center' : 'right center' }} />
        : <div style={{ width: '100%', height: '100%', display: 'flex', justifyContent: j }}><div style={{ height: '100%', aspectRatio: '1', borderRadius: '24%', background: merchant.logoColor || st.accent, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: el.h * 0.55 + 'cqw', fontFamily: fontFamily(st.font) }}>{merchant.logoLetter}</div></div>;
    }
    case 'stamps': return <Stamps el={el} st={st} card={card} logo={merchant.logoUrl} />;
    case 'progress': {
      const nt = card.nextTier;
      const pct = el.of === 'level' ? (nt ? nt.pct ?? 0 : 100) : card.rewards > 0 ? 100 : Math.round((card.stamps / Math.max(1, card.stampsRequired)) * 100);
      const txt = el.of === 'level' ? (nt ? 'باقي ' + countUnit(nt.remaining, nt.unit) + ' لـ' + nt.name : 'أعلى مستوى') : card.rewards > 0 ? 'المكافأة جاهزة' : (card.stampsRequired - card.stamps) + ' للمكافأة';
      return (
        <div style={{ width: '100%', ...T }}>
          {el.label && <div style={{ ...labelCss, display: 'flex', justifyContent: 'space-between' }}><span>{txt}</span><span dir="ltr">{pct}%</span></div>}
          <div style={{ height: Math.max(0.8, el.h * (el.label ? 0.35 : 0.8)) + 'cqw', borderRadius: 999, background: rgba(colorOf(el.color, st), 0.16), overflow: 'hidden' }}>
            <div style={{ width: pct + '%', height: '100%', borderRadius: 999, background: foilCss(st.finish) }} />
          </div>
        </div>
      );
    }
    case 'qr': return (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1cqw' }}>
        <div style={{ background: '#fff', borderRadius: '2cqw', padding: '2.2cqw', height: el.label ? '84%' : '100%', aspectRatio: '1', lineHeight: 0, boxShadow: '0 1cqw 3cqw -1cqw rgba(0,0,0,.35)' }}>
          {qrSrc ? <img src={qrSrc} alt={'رمز البطاقة ' + (card.code || '')} style={{ width: '100%', height: '100%' }} /> : <PlaceholderQr />}
        </div>
        {el.label && <span dir="ltr" style={{ fontSize: '2.6cqw', letterSpacing: '.18em', color: colorOf('label', st), fontFamily: fontFamily(st.font) }}>{card.code || 'XXXXXX'}</span>}
      </div>
    );
    case 'image': return el.assetId ? <img src={'/api/public/asset/' + el.assetId} alt="" style={{ width: '100%', height: '100%', objectFit: el.fit, borderRadius: el.radius + 'cqw' }} /> : (edit ? <div style={{ width: '100%', height: '100%', border: '1px dashed ' + rgba(st.fg, 0.4), borderRadius: el.radius + 'cqw', display: 'grid', placeItems: 'center', fontSize: '2.6cqw', color: st.label }}>صورة</div> : null);
    case 'line': return <div style={{ width: '100%', height: Math.max(1, el.h * 0.5) + 'px', minHeight: 1, background: colorOf(el.color, st) }} />;
    case 'chip': return <Chip finish={st.finish} />;
    case 'nfc': return <svg viewBox="0 0 20 28" width="100%" height="100%" aria-hidden="true"><path d="M3 9c2 3 2 7 0 10M8 6c3.5 4.5 3.5 11.5 0 16M13 3c5 6 5 16 0 22" fill="none" stroke={colorOf(el.color, st)} strokeWidth="2" strokeLinecap="round" /></svg>;
    case 'ornament': return <Ornament variant={el.variant} color={colorOf(el.color === 'fg' ? 'accent' : el.color, st)} />;
    default: return null;
  }
}

/** Position + box of one element in card units. */
export function elStyle(el, H) {
  return { position: 'absolute', left: el.x + '%', top: (el.y / H) * 100 + '%', width: el.w + '%', height: (el.h / H) * 100 + '%', opacity: el.opacity, display: 'flex', alignItems: 'center',
    justifyContent: el.align === 'center' ? 'center' : el.align === 'left' ? 'flex-start' : 'flex-end', ...(el.rot ? { transform: 'rotate(' + el.rot + 'deg)' } : null) };
}

/** A card drawn from its free layout: material, frame, then every element where the shop put it. */
export default function CardCanvas({ merchant, style: st, design, card, width = 340, qrSrc, side = 'front', branches = [], link = null, edit = false, children, shadow = true }) {
  const canvas = design.canvas;
  const H = (CANVAS_SHAPES[canvas.shape] || CANVAS_SHAPES.pass).h;
  const u = useMemo(() => 'm' + (++seq), []);
  const mat = useMemo(() => materialDoc(st, 1000, H * 10, { u }), [st, H, u]);
  const frame = useMemo(() => frameSvg(st, 1000, H * 10, u), [st, H, u]);
  const labels = useMemo(() => ({ ...Object.fromEntries(Object.entries(FIELD_DEFS).map(([k, v]) => [k, v.label])), ...Object.fromEntries((design.fields.custom || []).map((c) => [c.id, c.label])) }), [design.fields.custom]);
  const ctx = { info: merchant.info || {}, custom: design.fields.custom, branches, link, labels };
  const els = (side === 'back' ? canvas.back : canvas.front).filter((e) => !e.hidden || edit);
  return (
    <div className="cv-card" style={{ position: 'relative', width, maxWidth: '100%', aspectRatio: `100 / ${H}`, containerType: 'inline-size', borderRadius: (st.radius * (typeof width === 'number' ? width : 340)) / 340, overflow: 'hidden', background: st.bg, color: st.fg, fontFamily: fontFamily(st.font),
      boxShadow: shadow ? '0 30px 60px -28px rgba(0,0,0,.55), 0 2px 6px rgba(0,0,0,.12)' : 'none', isolation: 'isolate' }}>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: mat.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ') }} />
      {els.map((el) => (
        <div key={el.id} data-el={el.id} style={{ ...elStyle(el, H), ...boxCss(el, st), padding: el.box !== 'none' && !['stamps', 'qr', 'image', 'list', 'line'].includes(el.type) ? '0 2.2cqw' : 0, opacity: el.hidden ? 0.35 : el.opacity }}>
          {el.box === 'foil' && <FoilBorder finish={st.finish} radius={el.radius + 'cqw'} />}
          <ElementBody el={el} st={st} card={card} merchant={merchant} ctx={ctx} qrSrc={qrSrc} edit={edit} />
        </div>
      ))}
      {frame && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: frame.replace('<svg ', '<svg preserveAspectRatio="none" style="width:100%;height:100%;display:block" ') }} />}
      <div className="cv-sheen" aria-hidden="true" />
      {children}
    </div>
  );
}

export { BOX_STYLES };
