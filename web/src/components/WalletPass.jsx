import { MerchantBadge } from '../ui.jsx';
import { n } from '../fmt.js';

const BG = { 'house-teal': '#0A4F4E', 'house-coral': '#4A2222', 'house-blue': '#162B47', cups: '#0A4F4E', car: '#123B52', cake: '#7A3A3A', perfume: '#4B2A1F', burger: '#7A2E22', juice: '#1F5130', garden: '#7A2F4A', gym: '#1D2E40' };
const LAB = { 'house-teal': '#9FD6CF', 'house-coral': '#F5B5AA', 'house-blue': '#A9C6EC', cups: '#9FD6CF', car: '#A9D3EA', cake: '#F5C3BA', perfume: '#F2C9A0', burger: '#FFC2A8', juice: '#BFE6B3', garden: '#FFC4D4', gym: '#A9C6EC' };
export const PASS_BG = BG;

export function stripFolder(theme, color) { return theme === 'house' ? 'house-' + (color || 'teal') : theme; }
export function stripSrc(theme, color, idx) { return '/strips/' + stripFolder(theme, color) + '/' + idx + '.jpg'; }

/** Looks like the Apple Wallet store card the customer gets; the picture strip tells the 10-step story. */
export default function WalletPass({ merchant, theme, color, card, width = 340, qrSrc }) {
  const folder = stripFolder(theme, color);
  const bg = BG[folder] || BG['house-teal'], lab = LAB[folder] || LAB['house-teal'];
  const idx = card.stripIndex ?? 0;
  const strip = stripSrc(theme, color, idx);
  const L = { fontSize: 11, color: lab };
  return (
    <div style={{ width, maxWidth: '100%', borderRadius: 16, overflow: 'hidden', color: '#fff', background: bg, boxShadow: '0 24px 50px -22px rgba(16,49,47,.6)' }}>
      <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px 12px' }}>
        <div className="row" style={{ gap: 9 }}><MerchantBadge letter={merchant.logoLetter} color={merchant.logoColor} size={30} /><b style={{ fontWeight: 600, fontSize: 16 }}>{merchant.name}</b></div>
        <div style={{ textAlign: 'left', lineHeight: 1.15 }}><div style={L}>الطلّات</div><div className="num" style={{ fontSize: 20, fontWeight: 500 }}>{card.stamps}/{card.stampsRequired}</div></div>
      </div>
      <img src={strip} alt={card.rewards > 0 ? 'المكافأة جاهزة' : card.stamps + ' من ' + card.stampsRequired} style={{ width: '100%', aspectRatio: '1125 / 369', display: 'block', objectFit: 'cover' }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr', gap: 10, padding: '14px 16px 4px' }}>
        <div><div style={L}>العضو</div><div style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div></div>
        <div><div style={L}>{card.tierName ? 'الفئة' : 'المكافأة'}</div><div style={{ fontSize: 14 }}>{card.tierName || card.rewardText}</div></div>
        <div><div style={L}>النقاط</div><div className="num" style={{ fontSize: 14 }}>{n(card.points)}</div></div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '14px 0 18px' }}>
        <div style={{ background: '#fff', borderRadius: 10, padding: 8, lineHeight: 0 }}>
          {qrSrc ? <img src={qrSrc} alt={'رمز البطاقة ' + (card.code || '')} width="112" height="112" /> : <PlaceholderQr />}
        </div>
        <span style={{ ...L, direction: 'ltr' }}>{card.code || 'XXXXXX'}</span>
      </div>
    </div>
  );
}

function PlaceholderQr() {
  let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  let d = '';
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) { const f = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16); if (!f && r() > 0.52) d += `M${x} ${y}h1v1h-1z`; }
  for (const [x, y] of [[0, 0], [18, 0], [0, 18]]) d += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  return <svg width="112" height="112" viewBox="0 0 25 25" shapeRendering="crispEdges" aria-hidden="true"><path d={d} fill="#10312F" fillRule="evenodd" /></svg>;
}
