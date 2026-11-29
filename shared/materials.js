// Card materials and metallic finishes, drawn as SVG so the web card and the Apple Wallet strip look the same.
// Procedural ones (guilloche, contour, brushed metal, carbon, linen, grain, aurora, geometric) scale to any size;
// photographic ones are 3D renders in /materials/<name>.jpg.

export const FINISHES = {
  gold: { name: 'ذهبي', stops: ['#FFF3C4', '#E6C15C', '#B8862B', '#F5D77E'], ink: '#3A2A0C', medal: 'gold' },
  silver: { name: 'فضي', stops: ['#FFFFFF', '#D8DDE3', '#8E97A2', '#EEF1F4'], ink: '#23282E', medal: 'silver' },
  rose: { name: 'ذهبي وردي', stops: ['#FFE6DD', '#E6A796', '#A8644F', '#F2C5B8'], ink: '#3E1F17', medal: 'rose' },
  copper: { name: 'نحاسي', stops: ['#FFD9B8', '#D48A52', '#86461F', '#E9AA79'], ink: '#33190A', medal: 'rose' },
  champagne: { name: 'شامبانيا', stops: ['#FFF8E7', '#E9D8B0', '#A9905C', '#F3E7C9'], ink: '#3A2E17', medal: 'gold' },
  onyx: { name: 'أسود وذهبي', stops: ['#FFF3C4', '#E6C15C', '#B8862B', '#F5D77E'], ink: '#0D0D10', medal: 'onyx' }
};
export const FINISH_KEYS = Object.keys(FINISHES);

/** Materials a card can be made of. `photo` ones are 3D renders; `dark` says light text reads best on it. */
export const MATERIALS = {
  none: { name: 'لون واحد' },
  gradient: { name: 'تدرّج' },
  grain: { name: 'مطفي ناعم' },
  guilloche: { name: 'نقش الأوراق النقدية' },
  contour: { name: 'خطوط كنتورية' },
  geo: { name: 'نقش هندسي' },
  brushed: { name: 'معدن مصقول' },
  carbon: { name: 'كربون' },
  linen: { name: 'ورق كتّان' },
  aurora: { name: 'أضواء ناعمة' },
  sadu: { name: 'نسيج السدو' },
  night: { name: 'ليل الصحراء' },
  mashrabiya: { name: 'مشربية' },
  waves: { name: 'موج بحر عُمان' },
  dunes: { name: 'رمال عُمان', photo: true, dark: false, suggest: { bg: '#B9773E', fg: '#FFFFFF', label: '#FFE7C9', accent: '#FFE3B0' } },
  'marble-black': { name: 'رخام أسود', photo: true, dark: true, suggest: { bg: '#0E0E10', fg: '#F7F1E3', label: '#C9A55A', accent: '#D9B36A' } },
  marble: { name: 'رخام أبيض', photo: true, dark: false, suggest: { bg: '#EFEDE8', fg: '#1E1E1E', label: '#8A7448', accent: '#B8913F' } },
  titanium: { name: 'تيتانيوم', photo: true, dark: true, suggest: { bg: '#3B4048', fg: '#FFFFFF', label: '#C5CCD6', accent: '#E3E7EC' } },
  'silk-emerald': { hidden: true, name: 'حرير زمردي', photo: true, dark: true, suggest: { bg: '#0B4234', fg: '#FFFFFF', label: '#BFE3D2', accent: '#E2C27A' } },
  'silk-burgundy': { hidden: true, name: 'حرير عنابي', photo: true, dark: true, suggest: { bg: '#4A0F1E', fg: '#FFF4EC', label: '#F0C6B5', accent: '#E2C27A' } },
  'silk-navy': { hidden: true, name: 'حرير كحلي', photo: true, dark: true, suggest: { bg: '#121D35', fg: '#FFFFFF', label: '#B9C6E4', accent: '#D9B36A' } },
  'leather-black': { name: 'جلد أسود', photo: true, dark: true, suggest: { bg: '#141210', fg: '#F4ECDD', label: '#C9A55A', accent: '#D4AF6A' } },
  'leather-tan': { name: 'جلد طبيعي', photo: true, dark: true, suggest: { bg: '#6A4126', fg: '#FFF4E6', label: '#F0D2A8', accent: '#F2D9A6' } },
  'palm-shadow': { name: 'ظل النخيل', photo: true, dark: false, suggest: { bg: '#DCC4A6', fg: '#3B2A1A', label: '#7A5B3A', accent: '#9A7442' } },
  arabesque: { name: 'جص عربي', photo: true, dark: false, suggest: { bg: '#E9E1D3', fg: '#2B241B', label: '#7D6A4C', accent: '#A8813D' } }
};
export const MATERIAL_KEYS = Object.keys(MATERIALS);
export const materialSrc = (key) => (MATERIALS[key] && MATERIALS[key].photo ? '/materials/' + key + '.jpg' : null);

const f1 = (v) => (Math.round(v * 10) / 10).toString();

/** Linear metallic gradient for a finish. */
export function foilGradient(id, finish, angle = 35) {
  const st = (FINISHES[finish] || FINISHES.gold).stops;
  const a = (angle * Math.PI) / 180, x2 = 0.5 + Math.cos(a) / 2, y2 = 0.5 + Math.sin(a) / 2;
  return `<linearGradient id="${id}" x1="${f1(1 - x2)}" y1="${f1(1 - y2)}" x2="${f1(x2)}" y2="${f1(y2)}">`
    + `<stop offset="0" stop-color="${st[0]}"/><stop offset=".38" stop-color="${st[1]}"/><stop offset=".62" stop-color="${st[2]}"/><stop offset="1" stop-color="${st[3]}"/></linearGradient>`;
}

/** Small seeded random numbers, so a pattern looks the same on every screen and in the wallet. */
function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; }; }

function rosette(cx, cy, R, petals, depth, n = 160) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2, r = R * (1 - depth + depth * Math.sin(petals * t));
    d += (i ? 'L' : 'M') + f1(cx + r * Math.cos(t)) + ' ' + f1(cy + r * Math.sin(t));
  }
  return d + 'Z';
}

/**
 * The material as SVG markup for a W×H box: { defs, body }. `u` keeps ids unique when several cards share a page.
 * `photo` is the href for photographic materials (the server passes a data URI).
 */
export function materialSvg(style, W, H, { u = '', photo = null } = {}) {
  const m = style.material || 'none', s = W / 1000, acc = style.accent || '#C9A55A', bg = style.bg, bg2 = style.bg2 || style.stampBg2 || bg;
  let defs = `<linearGradient id="mg${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${bg2}"/></linearGradient>`
    + `<radialGradient id="mh${u}" cx=".3" cy=".15" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  let body = `<rect width="${W}" height="${H}" fill="${m === 'none' ? bg : `url(#mg${u})`}"/>`;
  const grain = (op) => {
    defs += `<filter id="mn${u}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${(0.8 / Math.max(0.3, s)).toFixed(2)}" numOctaves="1" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 ${op} 0"/></filter>`;
    body += `<rect width="${W}" height="${H}" filter="url(#mn${u})"/>`;
  };
  const info = MATERIALS[m];
  if (info && info.photo) {
    const href = photo || materialSrc(m);
    body = `<rect width="${W}" height="${H}" fill="${bg}"/><image href="${href}" xlink:href="${href}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>`;
    if (style.dim) body += `<rect width="${W}" height="${H}" fill="#000" opacity="${Math.min(0.7, Math.max(0, style.dim))}"/>`;
    return { defs: '', body };
  }
  switch (m) {
    case 'gradient': body += `<rect width="${W}" height="${H}" fill="url(#mh${u})"/>`; break;
    case 'grain': body += `<rect width="${W}" height="${H}" fill="url(#mh${u})"/>`; grain(0.09); break;
    case 'guilloche': {
      const R = Math.max(W, H) * 0.42, cx = W * 0.82, cy = H * 0.3;
      defs += `<path id="gq${u}" d="${rosette(0, 0, R, 11, 0.2)}" fill="none" stroke="${acc}" stroke-width="${f1(1.1 * s + 0.4)}"/>`
        + `<path id="gr${u}" d="${rosette(0, 0, R * 0.62, 7, 0.28)}" fill="none" stroke="${acc}" stroke-width="${f1(0.9 * s + 0.3)}"/>`;
      let g = `<g transform="translate(${f1(cx)} ${f1(cy)})" opacity=".32">`;
      for (let k = 0; k < 18; k++) g += `<use href="#gq${u}" xlink:href="#gq${u}" transform="rotate(${f1((k * 360) / 18 / 11)})"/>`;
      for (let k = 0; k < 12; k++) g += `<use href="#gr${u}" xlink:href="#gr${u}" transform="rotate(${f1((k * 360) / 12 / 7)})"/>`;
      body += g + '</g>';
      body += `<rect width="${W}" height="${H}" fill="url(#mh${u})"/>`; grain(0.05);
      break;
    }
    case 'contour': {
      const cx = W * 0.85, cy = H * 0.2; let g = `<g fill="none" stroke="${acc}" stroke-width="${f1(1.2 * s + 0.4)}" opacity=".26">`;
      for (let i = 1; i <= 16; i++) {
        const base = i * Math.max(W, H) * 0.075; let d = '';
        for (let k = 0; k <= 72; k++) {
          const t = (k / 72) * Math.PI * 2;
          const r = base * (1 + 0.08 * Math.sin(3 * t + i * 0.35) + 0.05 * Math.sin(5 * t + 1.3 + i * 0.2) + 0.025 * Math.sin(8 * t + i));
          d += (k ? 'L' : 'M') + f1(cx + r * Math.cos(t)) + ' ' + f1(cy + r * Math.sin(t) * 0.8);
        }
        g += `<path d="${d}Z"/>`;
      }
      body += g + '</g>'; grain(0.05);
      break;
    }
    case 'geo': {
      const c = 60 * s + 20, r1 = c * 0.33, r2 = c * 0.15; let star = '';
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2; const rr = i % 2 ? r2 : r1; star += (i ? 'L' : 'M') + f1(c / 2 + rr * Math.cos(a)) + ' ' + f1(c / 2 + rr * Math.sin(a)); }
      defs += `<pattern id="mp${u}" width="${f1(c)}" height="${f1(c)}" patternUnits="userSpaceOnUse"><path d="${star}Z" fill="none" stroke="${acc}" stroke-width="${f1(0.9 * s + 0.4)}" opacity=".3"/>`
        + `<path d="M0 0L${f1(c * 0.18)} ${f1(c * 0.18)}M${f1(c)} 0L${f1(c * 0.82)} ${f1(c * 0.18)}M0 ${f1(c)}L${f1(c * 0.18)} ${f1(c * 0.82)}M${f1(c)} ${f1(c)}L${f1(c * 0.82)} ${f1(c * 0.82)}" stroke="${acc}" stroke-width="${f1(0.8 * s + 0.3)}" opacity=".22"/></pattern>`;
      body += `<rect width="${W}" height="${H}" fill="url(#mp${u})"/><rect width="${W}" height="${H}" fill="url(#mh${u})"/>`;
      break;
    }
    case 'brushed': {
      defs += `<filter id="mb${u}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${(0.6 / Math.max(0.4, s)).toFixed(2)} ${(0.004 / Math.max(0.4, s)).toFixed(4)}" numOctaves="2" seed="3" stitchTiles="stitch"/>`
        + `<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .22 0"/></filter>`
        + `<linearGradient id="ms${u}" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".28"/><stop offset=".55" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
      body += `<rect width="${W}" height="${H}" filter="url(#mb${u})" opacity=".8"/><rect width="${W}" height="${H}" fill="url(#ms${u})"/>`;
      break;
    }
    case 'carbon': {
      const c = 10 * s + 4;
      defs += `<linearGradient id="ca${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>`
        + `<linearGradient id="cb${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>`
        + `<pattern id="mp${u}" width="${f1(c * 2)}" height="${f1(c * 2)}" patternUnits="userSpaceOnUse"><rect width="${f1(c)}" height="${f1(c)}" fill="url(#ca${u})"/><rect x="${f1(c)}" width="${f1(c)}" height="${f1(c)}" fill="url(#cb${u})"/>`
        + `<rect y="${f1(c)}" width="${f1(c)}" height="${f1(c)}" fill="url(#cb${u})"/><rect x="${f1(c)}" y="${f1(c)}" width="${f1(c)}" height="${f1(c)}" fill="url(#ca${u})"/></pattern>`;
      body += `<rect width="${W}" height="${H}" fill="url(#mp${u})"/><rect width="${W}" height="${H}" fill="url(#mh${u})"/>`;
      break;
    }
    case 'linen': {
      defs += `<filter id="ml${u}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${(0.5 / Math.max(0.4, s)).toFixed(2)} ${(0.03 / Math.max(0.4, s)).toFixed(3)}" numOctaves="2" seed="11" stitchTiles="stitch" result="a"/>`
        + `<feTurbulence type="fractalNoise" baseFrequency="${(0.03 / Math.max(0.4, s)).toFixed(3)} ${(0.5 / Math.max(0.4, s)).toFixed(2)}" numOctaves="2" seed="5" stitchTiles="stitch" result="b"/><feBlend in="a" in2="b" mode="multiply"/>`
        + `<feColorMatrix values="0 0 0 0 .35  0 0 0 0 .3  0 0 0 0 .25  0 0 0 .16 0"/></filter>`;
      body += `<rect width="${W}" height="${H}" filter="url(#ml${u})"/>`;
      break;
    }
    case 'aurora': {
      defs += `<filter id="ma${u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f1(Math.max(W, H) * 0.12)}"/></filter>`;
      body += `<g filter="url(#ma${u})" opacity=".85"><ellipse cx="${f1(W * 0.85)}" cy="${f1(H * 0.15)}" rx="${f1(W * 0.45)}" ry="${f1(H * 0.3)}" fill="${acc}" opacity=".55"/>`
        + `<ellipse cx="${f1(W * 0.1)}" cy="${f1(H * 0.8)}" rx="${f1(W * 0.5)}" ry="${f1(H * 0.35)}" fill="${style.label}" opacity=".45"/><ellipse cx="${f1(W * 0.55)}" cy="${f1(H * 0.55)}" rx="${f1(W * 0.3)}" ry="${f1(H * 0.2)}" fill="${bg2}" opacity=".7"/></g>`;
      grain(0.07);
      break;
    }
    case 'sadu': {
      const fg0 = style.fg || '#fff';
      // Bedouin Sadu weaving: two woven bands of triangles and diamonds, on a quiet woven ground
      const lab = style.label || acc, c = 44 * s + 12;
      const band = (y, h, id) => {
        defs += `<pattern id="${id}${u}" width="${f1(c)}" height="${f1(h)}" patternUnits="userSpaceOnUse" y="${f1(y)}">`
          + `<rect width="${f1(c)}" height="${f1(h)}" fill="#000" opacity=".28"/>`
          + `<rect y="${f1(h * 0.06)}" width="${f1(c)}" height="${f1(h * 0.05)}" fill="${fg0}" opacity=".8"/><rect y="${f1(h * 0.89)}" width="${f1(c)}" height="${f1(h * 0.05)}" fill="${fg0}" opacity=".8"/>`
          + `<path d="M0 ${f1(h * 0.16)}L${f1(c / 4)} ${f1(h * 0.24)}L${f1(c / 2)} ${f1(h * 0.16)}L${f1(c * 0.75)} ${f1(h * 0.24)}L${f1(c)} ${f1(h * 0.16)}" fill="none" stroke="${fg0}" stroke-width="${f1(1.2 * s + 0.5)}" opacity=".7"/>`
          + `<path d="M0 ${f1(h * 0.84)}L${f1(c / 4)} ${f1(h * 0.76)}L${f1(c / 2)} ${f1(h * 0.84)}L${f1(c * 0.75)} ${f1(h * 0.76)}L${f1(c)} ${f1(h * 0.84)}" fill="none" stroke="${fg0}" stroke-width="${f1(1.2 * s + 0.5)}" opacity=".7"/>`
          + `<path d="M0 ${f1(h * 0.7)}L${f1(c / 2)} ${f1(h * 0.3)}L${f1(c)} ${f1(h * 0.7)}Z" fill="${acc}" opacity=".9"/>`
          + `<path d="M${f1(c / 2)} ${f1(h * 0.42)}L${f1(c * 0.62)} ${f1(h * 0.6)}L${f1(c / 2)} ${f1(h * 0.78)}L${f1(c * 0.38)} ${f1(h * 0.6)}Z" fill="${bg}"/>`
          + `<path d="M${f1(c)} ${f1(h * 0.3)}L${f1(c * 1.1)} ${f1(h * 0.5)}L${f1(c)} ${f1(h * 0.7)}L${f1(c * 0.9)} ${f1(h * 0.5)}Z" fill="${lab}" opacity=".9"/>`
          + `<path d="M0 ${f1(h * 0.3)}L${f1(c * 0.1)} ${f1(h * 0.5)}L0 ${f1(h * 0.7)}L${f1(-c * 0.1)} ${f1(h * 0.5)}Z" fill="${lab}" opacity=".9"/></pattern>`;
        body += `<rect y="${f1(y)}" width="${W}" height="${f1(h)}" fill="url(#${id}${u})"/>`
          + `<rect y="${f1(y - 3 * s - 1)}" width="${W}" height="${f1(1.6 * s + 0.6)}" fill="${acc}" opacity=".75"/><rect y="${f1(y + h + 1.6 * s)}" width="${W}" height="${f1(1.6 * s + 0.6)}" fill="${acc}" opacity=".75"/>`;
      };
      const bh = Math.min(H * 0.13, 110 * s + 18);
      band(H * 0.035, bh, 'sa'); band(H - bh - H * 0.035, bh, 'sb');
      defs += `<filter id="mw${u}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${(0.9 / Math.max(0.4, s)).toFixed(2)} ${(0.06 / Math.max(0.4, s)).toFixed(3)}" numOctaves="2" seed="21" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/></filter>`;
      body += `<rect width="${W}" height="${H}" filter="url(#mw${u})"/>`;
      break;
    }
    case 'night': {
      // the sky over the desert: a seeded star field, a soft milky band and a thin gold crescent
      const R = rng(7), lab = style.label || '#fff';
      defs += `<filter id="mk${u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f1(Math.max(W, H) * 0.06)}"/></filter>`
        + `<radialGradient id="mt${u}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
      body += `<g filter="url(#mk${u})" opacity=".35"><ellipse cx="${f1(W * 0.45)}" cy="${f1(H * 0.42)}" rx="${f1(W * 0.75)}" ry="${f1(H * 0.07)}" transform="rotate(-28 ${f1(W * 0.45)} ${f1(H * 0.42)})" fill="${lab}"/></g>`;
      let st = `<g fill="#fff">`;
      for (let i = 0; i < 170; i++) { const x = R() * W, y = R() * H * 0.92, rr = (0.5 + R() * R() * 1.6) * (s * 1.6 + 0.4); st += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" opacity="${f1(0.25 + R() * 0.7)}"/>`; }
      st += '</g>';
      for (let i = 0; i < 6; i++) { const x = R() * W * 0.7 + W * 0.05, y = R() * H * 0.6 + H * 0.05, g = (5 + R() * 6) * (s * 1.4 + 0.5); st += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(g)}" fill="url(#mt${u})" opacity=".55"/>`; }
      body += st;
      const mr = Math.min(W, H) * 0.075, mx = W * 0.84, my = H * 0.13;
      defs += `<mask id="mm${u}"><circle cx="${f1(mx)}" cy="${f1(my)}" r="${f1(mr)}" fill="#fff"/><circle cx="${f1(mx + mr * 0.42)}" cy="${f1(my - mr * 0.18)}" r="${f1(mr * 0.88)}" fill="#000"/></mask>`
        + foilGradient('mf' + u, style.finish || 'gold', 50);
      body += `<circle cx="${f1(mx)}" cy="${f1(my)}" r="${f1(mr)}" fill="url(#mf${u})" mask="url(#mm${u})"/>`;
      // dune silhouette at the foot of the card
      body += `<path d="M0 ${f1(H * 0.9)} C${f1(W * 0.25)} ${f1(H * 0.84)} ${f1(W * 0.45)} ${f1(H * 0.95)} ${f1(W * 0.7)} ${f1(H * 0.88)} S${f1(W * 0.95)} ${f1(H * 0.86)} ${W} ${f1(H * 0.89)} V${H} H0Z" fill="#000" opacity=".28"/>`;
      grain(0.05);
      break;
    }
    case 'mashrabiya': {
      // carved wooden lattice with light falling through it from one corner
      const c = 72 * s + 22, sw = f1(1.3 * s + 0.5);
      let star = '';
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const rr = i % 2 ? c * 0.17 : c * 0.3; star += (i ? 'L' : 'M') + f1(c / 2 + rr * Math.cos(a)) + ' ' + f1(c / 2 + rr * Math.sin(a)); }
      defs += `<pattern id="mq${u}" width="${f1(c)}" height="${f1(c)}" patternUnits="userSpaceOnUse"><g fill="none" stroke="${acc}" stroke-width="${sw}">`
        + `<circle cx="0" cy="0" r="${f1(c / 2)}"/><circle cx="${f1(c)}" cy="0" r="${f1(c / 2)}"/><circle cx="0" cy="${f1(c)}" r="${f1(c / 2)}"/><circle cx="${f1(c)}" cy="${f1(c)}" r="${f1(c / 2)}"/>`
        + `<path d="${star}Z"/><circle cx="${f1(c / 2)}" cy="${f1(c / 2)}" r="${f1(c * 0.08)}"/></g></pattern>`
        + `<radialGradient id="mj${u}" cx=".88" cy=".08" r=".95"><stop offset="0" stop-color="${style.label || '#fff'}" stop-opacity=".55"/><stop offset=".55" stop-color="${style.label || '#fff'}" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>`
        + `<linearGradient id="mz${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".7" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient>`
        + `<mask id="mx${u}"><rect width="${W}" height="${H}" fill="url(#mz${u})"/></mask>`;
      body += `<rect width="${W}" height="${H}" fill="url(#mj${u})"/><rect width="${W}" height="${H}" fill="url(#mq${u})" opacity=".42" mask="url(#mx${u})"/>`;
      grain(0.06);
      break;
    }
    case 'waves': {
      // the Sea of Oman: calm layered swells rising from the bottom, catching light
      const lab = style.label || acc;
      let g = `<g fill="none" stroke-linecap="round">`;
      for (let i = 0; i < 14; i++) {
        const y0 = H * (0.52 + i * 0.034), amp = H * (0.014 + i * 0.0018), ph = i * 0.32;
        let d = '';
        for (let x = 0; x <= 60; x++) { const t = x / 60; d += (x ? 'L' : 'M') + f1(t * W) + ' ' + f1(y0 + amp * Math.sin(t * Math.PI * 2 * 1.3 + ph) + amp * 0.35 * Math.sin(t * Math.PI * 2 * 3.1 + ph * 1.4)); }
        g += `<path d="${d}" stroke="${i % 4 === 0 ? lab : acc}" stroke-width="${f1((0.8 + i * 0.09) * s + 0.4)}" opacity="${f1(0.1 + i * 0.022)}"/>`;
      }
      body += g + '</g>';
      defs += `<radialGradient id="mv${u}" cx=".75" cy=".1" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
      body += `<rect width="${W}" height="${H}" fill="url(#mv${u})"/>`; grain(0.05);
      break;
    }
    default: break;
  }
  return { defs, body };
}

/** A complete SVG document of the material (for the web card's background layer). */
export function materialDoc(style, W, H, opts = {}) {
  const { defs, body } = materialSvg(style, W, H, opts);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;
}

/** Decorative frame inset from the card edge: hairline, double line or corner brackets. */
export function frameSvg(style, W, H, u = '') {
  const f = style.frame || 'none';
  if (f === 'none') return '';
  const i = Math.min(W, H) * 0.035, r = Math.max(0, (style.radius ?? 16) * (W / 340) - i * 0.6), sw = Math.max(1, W / 340);
  const grad = foilGradient('fr' + u, style.finish || 'gold');
  const stroke = `url(#fr${u})`;
  let g = `<defs>${grad}</defs>`;
  if (f === 'hairline' || f === 'double') g += `<rect x="${f1(i)}" y="${f1(i)}" width="${f1(W - 2 * i)}" height="${f1(H - 2 * i)}" rx="${f1(r)}" fill="none" stroke="${stroke}" stroke-width="${f1(sw)}" opacity=".85"/>`;
  if (f === 'double') { const j = i + 4 * sw; g += `<rect x="${f1(j)}" y="${f1(j)}" width="${f1(W - 2 * j)}" height="${f1(H - 2 * j)}" rx="${f1(Math.max(0, r - 4 * sw))}" fill="none" stroke="${stroke}" stroke-width="${f1(sw * 0.6)}" opacity=".6"/>`; }
  if (f === 'stitch') {
    // saddle stitching in metallic thread, with the tiny shadow each stitch casts into the leather
    const j = i * 0.9, d = f1(sw * 6), gap = f1(sw * 3.6), rr = f1(Math.max(0, r));
    g += `<rect x="${f1(j)}" y="${f1(j + sw * 0.9)}" width="${f1(W - 2 * j)}" height="${f1(H - 2 * j)}" rx="${rr}" fill="none" stroke="#000" stroke-width="${f1(sw * 2.1)}" stroke-dasharray="${d} ${gap}" stroke-linecap="round" opacity=".45"/>`
      + `<rect x="${f1(j)}" y="${f1(j)}" width="${f1(W - 2 * j)}" height="${f1(H - 2 * j)}" rx="${rr}" fill="none" stroke="${stroke}" stroke-width="${f1(sw * 1.9)}" stroke-dasharray="${d} ${gap}" stroke-linecap="round"/>`;
  }
  if (f === 'corners') {
    const L = Math.min(W, H) * 0.12;
    const c = (x, y, dx, dy) => `<path d="M${f1(x)} ${f1(y + dy * L)}V${f1(y)}H${f1(x + dx * L)}" fill="none" stroke="${stroke}" stroke-width="${f1(sw * 1.4)}" stroke-linecap="round"/>`;
    g += c(i, i, 1, 1) + c(W - i, i, -1, 1) + c(i, H - i, 1, -1) + c(W - i, H - i, -1, -1);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}</svg>`;
}
