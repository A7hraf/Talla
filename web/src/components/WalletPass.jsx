import { useMemo } from 'react';
import { MerchantBadge, Icon } from '../ui.jsx';
import { n, omr } from '../fmt.js';
import { normalizeDesign, storySrc, stripSvg, styleFor, fieldRow, headerRow, DEFAULT_FIELDS, fontFamily, materialDoc, frameSvg } from '../../../shared/design.js';
import CardCanvas from './CardCanvas.jsx';

export function stripSrc(theme, color, idx) { return '/strips/' + (theme === 'house' ? 'house-' + (color || 'teal') : theme) + '/' + idx + '.jpg'; }

/** Merchant + design props for a card from the console's merchant/program objects. */
export function consoleCard(merchant, program, tierKey = 'regular') {
  const design = program && program.design ? normalizeDesign(program.design) : normalizeDesign(null, { theme: program && program.theme, color: program && program.color });
  return {
    merchant: { name: merchant.name, logoLetter: merchant.logo_letter, logoColor: merchant.logo_color, logoUrl: design.logoAssetId ? '/api/public/asset/' + design.logoAssetId : null, logoText: design.logoText, info: merchant.info || {} },
    style: styleFor(design, tierKey),
    design
  };
}

/** The card as the customer sees it in Apple Wallet: header, picture strip, the shop's chosen fields, QR. Back side: the shop's back fields. */
export default function WalletPass(props) {
  if (props.design && props.design.canvas && props.design.canvas.on && !props.classic) {
    const style = props.style || props.design.base;
    return <CardCanvas {...props} style={style} />;
  }
  return <ClassicPass {...props} />;
}

let seq = 0;
function ClassicPass({ merchant, style: styleProp, design, card, width = 340, qrSrc, theme, color, side = 'front', branches = [], hideQr = false, link = null }) {
  const style = styleProp || normalizeDesign(null, { theme, color }).base;
  const u = useMemo(() => 'w' + (++seq), []);
  const mat = style.material && style.material !== 'none';
  const matDoc = useMemo(() => (mat ? materialDoc(style, 1000, 1500, { u }) : null), [style, mat, u]);
  const frame = useMemo(() => frameSvg(style, 1000, 1500, u), [style, u]);
  const fields = (design && design.fields) || DEFAULT_FIELDS;
  const idx = card.stripIndex ?? 0;
  const logoHref = merchant.logoUrl || null;
  const svg = useMemo(() => (style.layout === 'story' ? null : stripSvg(style, { stamps: card.stamps, required: card.stampsRequired, rewards: card.rewards }, { logo: logoHref, transparent: mat && style.layout === 'stamps' })), [style, card.stamps, card.stampsRequired, card.rewards, logoHref, mat]);
  const L = { fontSize: 11, color: style.label, letterSpacing: 0.2 };
  const ctx = { info: merchant.info || {}, custom: fields.custom, branches, link };
  const front = fields.front.map((f) => fieldRow(f, card, ctx)).filter(Boolean);
  const head = headerRow(fields.header, card);
  const title = merchant.logoText || merchant.name;
  const shell = { width, maxWidth: '100%', borderRadius: style.radius ?? 16, overflow: 'hidden', color: style.fg, background: style.bg, boxShadow: '0 24px 50px -22px rgba(16,49,47,.6)', transition: 'background .3s ease, color .3s ease', position: 'relative', isolation: 'isolate', fontFamily: fontFamily(style.font) };
  const layers = (
    <>
      {matDoc && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: matDoc.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ') }} />}
      {frame && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: frame.replace('<svg ', '<svg preserveAspectRatio="none" style="width:100%;height:100%;display:block" ') }} />}
    </>
  );

  if (side === 'back') {
    const rows = fields.back.map((f) => fieldRow(f, card, ctx)).filter(Boolean);
    return (
      <div style={{ ...shell, background: '#F7F7F5', color: '#10312F', minHeight: width * 1.25, padding: '18px 18px 22px' }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><b>{title}</b><span style={{ fontSize: 12, color: '#5B6F6D' }}>خلف البطاقة</span></div>
        {rows.length === 0 && <p style={{ fontSize: 13, color: '#5B6F6D' }}>اختر ما يظهر هنا من «حقول البطاقة».</p>}
        {rows.map((f) => <div key={f.id} style={{ padding: '9px 0', borderTop: '1px solid #E4E8E7' }}><div style={{ fontSize: 11, color: '#5B6F6D' }}>{f.label}</div><div style={{ fontSize: 14, whiteSpace: 'pre-wrap', direction: ['website', 'instagram', 'phone', 'whatsapp', 'link'].includes(f.id) ? 'ltr' : undefined, textAlign: 'right', wordBreak: 'break-word' }}>{f.value}</div></div>)}
      </div>
    );
  }

  const storyImg = style.layout === 'story' ? storySrc(style, idx) : null;
  return (
    <div style={shell} className="cv-card">
      {layers}
      <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px 12px', gap: 10 }}>
        <div className="row" style={{ gap: 9, minWidth: 0 }}>
          {merchant.logoUrl ? <img src={merchant.logoUrl} alt="" style={{ height: 30, maxWidth: 110, objectFit: 'contain', borderRadius: 6 }} /> : <MerchantBadge letter={merchant.logoLetter} color={merchant.logoColor} size={30} />}
          <b style={{ fontWeight: 600, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</b>
        </div>
        {head && <div style={{ textAlign: 'left', lineHeight: 1.15, flex: 'none', maxWidth: '45%' }}><div style={L}>{head.label}</div><div className="num" style={{ fontSize: 20, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{head.value}</div></div>}
      </div>
      {style.layout === 'story'
        ? (storyImg ? <img src={storyImg} alt={card.rewards > 0 ? 'المكافأة جاهزة' : card.stamps + ' من ' + card.stampsRequired} style={{ width: '100%', aspectRatio: '1125 / 369', display: 'block', objectFit: 'cover' }} /> : <div style={{ aspectRatio: '1125 / 369', background: style.stampBg, display: 'grid', placeItems: 'center', fontSize: 13, color: style.label }}>ارفع صور قصتك</div>)
        : <div role="img" aria-label={card.stamps + ' من ' + card.stampsRequired} style={{ width: '100%', aspectRatio: '1125 / 369', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ') }} />}
      {front.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: front.length === 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '10px 14px', padding: '14px 16px 4px' }}>
        {front.map((f) => <div key={f.id} style={{ minWidth: 0 }}><div style={L}>{f.label}</div><div className="num" style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.value}</div></div>)}
      </div>}
      {hideQr ? <div style={{ height: 16 }} /> : <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '14px 0 18px' }}>
        <div style={{ background: '#fff', borderRadius: 10, padding: 8, lineHeight: 0 }}>
          {qrSrc ? <img src={qrSrc} alt={'رمز البطاقة ' + (card.code || '')} width="112" height="112" /> : <PlaceholderQr />}
        </div>
        <span style={{ ...L, direction: 'ltr' }}>{card.code || 'XXXXXX'}</span>
      </div>}
    </div>
  );
}

/** Just the picture strip (story image or generated stamp/banner SVG). */
export function Strip({ style, card, className, radius = 18, logo = null }) {
  const svg = useMemo(() => (style && style.layout !== 'story' ? stripSvg(style, { stamps: card.stamps, required: card.stampsRequired, rewards: card.rewards }, { logo }) : null), [style, card.stamps, card.stampsRequired, card.rewards, logo]);
  const box = { width: '100%', borderRadius: radius, overflow: 'hidden', display: 'block', aspectRatio: '1125/369' };
  if (!style || style.layout === 'story') return <img className={className} src={style ? storySrc(style, card.stripIndex ?? 0) || '' : card.strip} alt="" style={{ ...box, objectFit: 'cover', background: style ? style.stampBg : undefined }} />;
  return <div className={className} aria-hidden="true" style={{ ...box, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ') }} />;
}

export function FlipHint({ onClick, side }) {
  return <button className="btn btn-ghost btn-sm" onClick={onClick}><Icon name="card" size={16} />{side === 'front' ? 'اعرض خلف البطاقة' : 'اعرض الوجه'}</button>;
}

function PlaceholderQr() {
  let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  let d = '';
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) { const f = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16); if (!f && r() > 0.52) d += `M${x} ${y}h1v1h-1z`; }
  for (const [x, y] of [[0, 0], [18, 0], [0, 18]]) d += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  return <svg width="112" height="112" viewBox="0 0 25 25" shapeRendering="crispEdges" aria-hidden="true"><path d={d} fill="#10312F" fillRule="evenodd" /></svg>;
}
