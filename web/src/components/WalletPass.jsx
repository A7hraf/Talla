import { useMemo } from 'react';
import { MerchantBadge, Icon } from '../ui.jsx';
import { n, omr } from '../fmt.js';
import { normalizeDesign, storyFolder, stripSvg, styleFor } from '../../../shared/design.js';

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

const FIELD = {
  name: (c) => ['العضو', c.name],
  tier: (c) => ['الفئة', c.tierName || 'عادي'],
  points: (c) => ['النقاط', n(c.points || 0)],
  cashback: (c) => ['كاش باك', omr(c.cashback || 0)],
  stamps: (c) => ['الأختام', (c.rewards ? c.stampsRequired : c.stamps) + '/' + c.stampsRequired],
  reward: (c) => ['المكافأة', c.rewards > 0 ? 'جاهزة' : 'بعد ' + Math.max(0, c.stampsRequired - c.stamps)]
};

/** The card as the customer sees it in Apple Wallet: header, picture strip, fields, QR. Back side shows shop info. */
export default function WalletPass({ merchant, style: styleProp, design, card, width = 340, qrSrc, theme, color, side = 'front', branches = [], hideQr = false }) {
  const style = styleProp || normalizeDesign(null, { theme, color }).base;
  const front = (design && design.front) || ['tier', 'points'];
  const showName = !design || design.showName !== false;
  const idx = card.stripIndex ?? 0;
  const svg = useMemo(() => (style.layout === 'story' ? null : stripSvg(style, { stamps: card.stamps, required: card.stampsRequired, rewards: card.rewards })), [style, card.stamps, card.stampsRequired, card.rewards]);
  const L = { fontSize: 11, color: style.label, letterSpacing: 0.2 };
  const fields = [...(showName ? ['name'] : []), ...front.filter((f) => f !== 'name')].slice(0, 3);
  const title = (merchant.logoText || merchant.name);
  const shell = { width, maxWidth: '100%', borderRadius: 16, overflow: 'hidden', color: style.fg, background: style.bg, boxShadow: '0 24px 50px -22px rgba(16,49,47,.6)', transition: 'background .3s ease, color .3s ease' };

  if (side === 'back') {
    const info = merchant.info || {};
    const rows = [['about', 'عن المحل'], ['hours', 'ساعات العمل'], ['phone', 'الهاتف'], ['whatsapp', 'واتساب'], ['website', 'الموقع'], ['instagram', 'إنستغرام'], ['terms', 'الشروط']].filter(([k]) => info[k]);
    return (
      <div style={{ ...shell, background: '#F7F7F5', color: '#10312F', minHeight: width * 1.25, padding: '18px 18px 22px' }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><b>{title}</b><span style={{ fontSize: 12, color: '#5B6F6D' }}>خلف البطاقة</span></div>
        {rows.length === 0 && branches.length === 0 && <p style={{ fontSize: 13, color: '#5B6F6D' }}>أضف معلومات المحل (الساعات، الهاتف، إنستغرام…) لتظهر هنا.</p>}
        {rows.map(([k, l]) => <div key={k} style={{ padding: '9px 0', borderTop: '1px solid #E4E8E7' }}><div style={{ fontSize: 11, color: '#5B6F6D' }}>{l}</div><div style={{ fontSize: 14, whiteSpace: 'pre-wrap', direction: ['website', 'instagram', 'phone', 'whatsapp'].includes(k) ? 'ltr' : undefined, textAlign: 'right' }}>{info[k]}</div></div>)}
        {branches.length > 0 && <div style={{ padding: '9px 0', borderTop: '1px solid #E4E8E7' }}><div style={{ fontSize: 11, color: '#5B6F6D' }}>الفروع</div>{branches.map((b, i) => <div key={i} style={{ fontSize: 14 }}>{b.name}{b.address ? ' · ' + b.address : ''}</div>)}</div>}
      </div>
    );
  }

  return (
    <div style={shell}>
      <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px 12px', gap: 10 }}>
        <div className="row" style={{ gap: 9, minWidth: 0 }}>
          {merchant.logoUrl ? <img src={merchant.logoUrl} alt="" style={{ height: 30, maxWidth: 110, objectFit: 'contain', borderRadius: 6 }} /> : <MerchantBadge letter={merchant.logoLetter} color={merchant.logoColor} size={30} />}
          <b style={{ fontWeight: 600, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</b>
        </div>
        <div style={{ textAlign: 'left', lineHeight: 1.15, flex: 'none' }}><div style={L}>الطلّات</div><div className="num" style={{ fontSize: 20, fontWeight: 500 }}>{card.rewards ? card.stampsRequired : card.stamps}/{card.stampsRequired}</div></div>
      </div>
      {style.layout === 'story'
        ? <img src={'/strips/' + storyFolder(style) + '/' + idx + '.jpg'} alt={card.rewards > 0 ? 'المكافأة جاهزة' : card.stamps + ' من ' + card.stampsRequired} style={{ width: '100%', aspectRatio: '1125 / 369', display: 'block', objectFit: 'cover' }} />
        : <div role="img" aria-label={card.stamps + ' من ' + card.stampsRequired} style={{ width: '100%', aspectRatio: '1125 / 369', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ') }} />}
      <div style={{ display: 'grid', gridTemplateColumns: fields.length === 3 ? '1.3fr 1fr 1fr' : fields.length === 2 ? '1.3fr 1fr' : '1fr', gap: 10, padding: '14px 16px 4px' }}>
        {fields.map((f) => { const [l, v] = FIELD[f](card); return <div key={f} style={{ minWidth: 0 }}><div style={L}>{l}</div><div className={f === 'name' ? '' : 'num'} style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v}</div></div>; })}
      </div>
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
export function Strip({ style, card, className, radius = 18 }) {
  const svg = useMemo(() => (style && style.layout !== 'story' ? stripSvg(style, { stamps: card.stamps, required: card.stampsRequired, rewards: card.rewards }) : null), [style, card.stamps, card.stampsRequired, card.rewards]);
  const box = { width: '100%', borderRadius: radius, overflow: 'hidden', display: 'block', aspectRatio: '1125/369' };
  if (!style || style.layout === 'story') return <img className={className} src={style ? '/strips/' + storyFolder(style) + '/' + (card.stripIndex ?? 0) + '.jpg' : card.strip} alt="" style={{ ...box, objectFit: 'cover' }} />;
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
