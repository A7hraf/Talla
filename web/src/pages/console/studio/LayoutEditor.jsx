import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Switch, useToast } from '../../../ui.jsx';
import CardCanvas from '../../../components/CardCanvas.jsx';
import { FIELD_DEFS, FONTS, FONT_KEYS, fontFamily } from '../../../../../shared/design.js';
import { CANVAS_SHAPES, EL_TYPES, BOX_STYLES, ORNAMENTS, PROGRESS_OF, LAYOUT_PRESETS, presetLayout, cleanElement, newId } from '../../../../../shared/canvas.js';
import { ImagePick } from './parts.jsx';

const ADDABLE = ['field', 'text', 'title', 'logo', 'stamps', 'progress', 'qr', 'level', 'list', 'box', 'line', 'image', 'chip', 'nfc', 'ornament'];
const TEXTUAL = new Set(['field', 'text', 'title', 'level', 'list', 'progress']);
const COLORS = [['fg', 'النص'], ['label', 'العناوين'], ['accent', 'المعدني'], ['white', 'أبيض'], ['black', 'أسود']];
const SNAP = 1.2;

function elName(el, labels) {
  if (el.type === 'field') return labels[el.field] || el.field;
  if (el.type === 'text') return '«' + (el.text || '').slice(0, 14) + '»';
  return EL_TYPES[el.type].name;
}

/** Drag/resize surface laid over the card. */
function Stage({ canvas, side, sel, setSel, onChange, onStart, H, width, children }) {
  const ref = useRef(null);
  const [guides, setGuides] = useState([]);
  const els = canvas[side];
  const begin = (e, el, mode) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const wasSel = sel === el.id;
    setSel(el.id);
    const rect = ref.current.getBoundingClientRect(), k = 100 / rect.width;
    const pt = { x: (e.clientX - rect.left) * k, y: (e.clientY - rect.top) * k };
    let moved = false;
    if (el.locked) return;
    onStart();
    if (mode === 'rot') {
      const cx = rect.left + ((el.x + el.w / 2) / k), cy = rect.top + ((el.y + el.h / 2) / k);
      const mv = (ev) => {
        let a = Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90;
        if (a > 180) a -= 360;
        if (!ev.altKey) { const s = Math.round(a / 15) * 15; if (Math.abs(s - a) < 4) a = s; }
        onChange(el.id, { rot: Math.round(a) });
      };
      const done = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', done); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', done);
      return;
    }
    const s0 = { px: e.clientX, py: e.clientY, x: el.x, y: el.y, w: el.w, h: el.h };
    const others = els.filter((o) => o.id !== el.id && !o.hidden);
    const xs = [0, 4, 50, 96, 100, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
    const ys = [0, 4, H / 2, H - 4, H, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
    const snap1 = (vals, cands, free) => {
      if (free) return { d: 0, g: null };
      let best = null;
      for (const v of vals) for (const c of cands) { const d = c - v; if (Math.abs(d) <= SNAP && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, g: c }; }
      return best || { d: 0, g: null };
    };
    const move = (ev) => {
      const dx = (ev.clientX - s0.px) * k, dy = (ev.clientY - s0.py) * k, free = ev.altKey;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 0.6) return;
      moved = true;
      let { x, y, w, h } = s0;
      const g = [];
      if (mode === 'move') {
        x = s0.x + dx; y = s0.y + dy;
        const sx = snap1([x, x + w / 2, x + w], xs, free), sy = snap1([y, y + h / 2, y + h], ys, free);
        x += sx.d; y += sy.d; if (sx.g != null) g.push({ x: sx.g }); if (sy.g != null) g.push({ y: sy.g });
        // never lose an element off the card: keep a sliver inside so it can be grabbed back
        x = Math.min(97, Math.max(Math.max(-20, 3 - w), x)); y = Math.min(Math.min(170, H - 3), Math.max(Math.max(-20, 3 - h), y));
      } else {
        if (mode.includes('l')) { w = Math.max(2, s0.w - dx); x = s0.x + s0.w - w; }
        if (mode.includes('r')) w = Math.max(2, s0.w + dx);
        if (mode.includes('t')) { h = Math.max(1, s0.h - dy); y = s0.y + s0.h - h; }
        if (mode.includes('b')) h = Math.max(1, s0.h + dy);
        // square things keep their shape unless Shift is held
        if (!ev.shiftKey && (el.type === 'qr' || el.type === 'chip' || el.type === 'nfc') && mode.length === 2) { h = w * (s0.h / s0.w); if (mode.includes('t')) y = s0.y + s0.h - h; }
        if (mode.includes('l')) { const sx = snap1([x], xs, free); if (sx.g != null) { x += sx.d; w -= sx.d; g.push({ x: sx.g }); } }
        if (mode.includes('r')) { const sx = snap1([x + w], xs, free); if (sx.g != null) { w += sx.d; g.push({ x: sx.g }); } }
        if (mode.includes('t')) { const sy = snap1([y], ys, free); if (sy.g != null) { y += sy.d; h -= sy.d; g.push({ y: sy.g }); } }
        if (mode.includes('b')) { const sy = snap1([y + h], ys, free); if (sy.g != null) { h += sy.d; g.push({ y: sy.g }); } }
      }
      const r = (v) => Math.round(v * 2) / 2;
      setGuides(g);
      onChange(el.id, { x: r(x), y: r(y), w: r(w), h: r(h) });
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setGuides([]);
      // clicking an already-selected element again picks the one under it, so stacked items are always reachable
      if (!moved && wasSel && mode === 'move') {
        const under = [...els].reverse().filter((o) => !o.hidden && pt.x >= o.x && pt.x <= o.x + o.w && pt.y >= o.y && pt.y <= o.y + o.h);
        if (under.length > 1) { const i = under.findIndex((o) => o.id === el.id); setSel(under[(i + 1) % under.length].id); }
      }
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  return (
    <div className="cv-stage" style={{ width }} onPointerDown={() => setSel(null)}>
      <div ref={ref} style={{ position: 'relative' }}>
        {children}
        <div className="cv-overlay" aria-hidden="true">
          {els.map((el) => (
            <div key={el.id} data-el={el.type} className={'cv-hit' + (sel === el.id ? ' on' : '') + (el.hidden ? ' hid' : '') + (el.locked ? ' locked' : '') + (el.h < 3 || el.w < 5 ? ' thin' : '')}
              style={{ left: el.x + '%', top: (el.y / H) * 100 + '%', width: el.w + '%', height: (el.h / H) * 100 + '%', zIndex: sel === el.id ? 5 : undefined, transform: el.rot ? 'rotate(' + el.rot + 'deg)' : undefined }}
              onPointerDown={(e) => begin(e, el, 'move')}>
              {sel === el.id && !el.locked && (el.h < 3 ? ['l', 'r'] : el.w < 5 ? ['t', 'b'] : ['tl', 'tr', 'bl', 'br', 't', 'b', 'l', 'r']).map((m) => <span key={m} className={'cv-h cv-h-' + m} onPointerDown={(e) => begin(e, el, m)} />)}
              {sel === el.id && !el.locked && <span className="cv-rot" title="اسحب للتدوير (Alt لإيقاف الالتقاط كل 15°)" onPointerDown={(e) => begin(e, el, 'rot')} />}
              {el.locked && sel === el.id && <span className="cv-lockb"><Icon name="lock" size={11} /></span>}
            </div>
          ))}
          {guides.map((g, i) => <div key={i} className="cv-guide" style={g.x != null ? { left: g.x + '%', top: 0, bottom: 0, width: 1 } : { top: (g.y / H) * 100 + '%', left: 0, right: 0, height: 1 }} />)}
        </div>
      </div>
    </div>
  );
}

function Seg({ value, options, onChange, label }) {
  return <div className="seg seg-sm" role="group" aria-label={label}>{options.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>;
}

function ColorPick({ value, onChange, style }) {
  const isHex = /^#/.test(value || '');
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      {COLORS.map(([k, l]) => <button key={k} type="button" className={'swatch' + (value === k ? ' on' : '')} title={l} aria-label={l} onClick={() => onChange(k)}
        style={{ background: k === 'white' ? '#fff' : k === 'black' ? '#000' : style[k] || style.accent }} />)}
      <label className={'swatch swatch-in' + (isHex ? ' on' : '')} title="لون آخر" style={{ background: isHex ? value : undefined }}><input type="color" aria-label="لون آخر" value={isHex ? value : '#C9A55A'} onChange={(e) => onChange(e.target.value.toUpperCase())} /></label>
    </div>
  );
}

function Range({ label, value, min, max, step = 0.1, onChange, unit = '' }) {
  return (
    <label className="rng"><span className="label">{label} <b className="num">{Math.round(value * 100) / 100}{unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
  );
}

function Props({ el, up, style, design, side, labels, fieldOptions }) {
  const isText = TEXTUAL.has(el.type);
  return (
    <div className="cv-props">
      {el.type === 'field' && (
        <>
          <label className="label" htmlFor="pf">الحقل</label>
          <select id="pf" className="select" value={el.field} onChange={(e) => up({ field: e.target.value })}>{fieldOptions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <div className="row" style={{ justifyContent: 'space-between' }}><span>اعرض العنوان فوق القيمة</span><Switch checked={el.label} onChange={(v) => up({ label: v })} label="العنوان" /></div>
          {el.label && <input className="input" placeholder={'العنوان: ' + (labels[el.field] || '')} value={el.labelText} maxLength={30} onChange={(e) => up({ labelText: e.target.value })} />}
        </>
      )}
      {el.type === 'text' && <><label className="label" htmlFor="ptx">النص</label><textarea id="ptx" className="input" rows={3} maxLength={240} value={el.text} onChange={(e) => up({ text: e.target.value })} /></>}
      {el.type === 'list' && (
        <>
          <span className="label">ما يظهر في الصندوق</span>
          <div className="chk-grid">{fieldOptions.map(([k, l]) => <label key={k} className="chk"><input type="checkbox" checked={el.fields.includes(k)} onChange={(e) => up({ fields: e.target.checked ? [...el.fields, k] : el.fields.filter((f) => f !== k) })} />{l}</label>)}</div>
          <div className="row" style={{ justifyContent: 'space-between' }}><span>عناوين الحقول</span><Switch checked={el.label} onChange={(v) => up({ label: v })} label="العناوين" /></div>
        </>
      )}
      {el.type === 'image' && <ImagePick label="الصورة" hint="PNG شفاف أو صورة، حتى 900 بكسل" kind="art" value={el.assetId} onChange={(v) => up({ assetId: v })} square />}
      {el.type === 'image' && <Seg label="الملاءمة" value={el.fit} onChange={(v) => up({ fit: v })} options={[['contain', 'كاملة'], ['cover', 'تملأ الإطار']]} />}
      {el.type === 'ornament' && <Seg label="الزخرفة" value={el.variant} onChange={(v) => up({ variant: v })} options={Object.entries(ORNAMENTS)} />}
      {el.type === 'progress' && <><Seg label="يقيس" value={el.of} onChange={(v) => up({ of: v })} options={Object.entries(PROGRESS_OF)} /><div className="row" style={{ justifyContent: 'space-between' }}><span>اعرض النص فوق الشريط</span><Switch checked={el.label} onChange={(v) => up({ label: v })} label="النص" /></div></>}
      {el.type === 'qr' && <div className="row" style={{ justifyContent: 'space-between' }}><span>رقم البطاقة تحت الرمز</span><Switch checked={el.label} onChange={(v) => up({ label: v })} label="رقم البطاقة" /></div>}
      {el.type === 'stamps' && <div className="row" style={{ justifyContent: 'space-between' }}><span>شفافة فوق خامة البطاقة</span><Switch checked={el.bare} onChange={(v) => up({ bare: v })} label="شفافة" /></div>}

      {isText && (
        <div className="cv-group">
          <span className="cv-group-t">الخط</span>
          <select className="select" aria-label="الخط" value={el.font} onChange={(e) => up({ font: e.target.value })} style={{ fontFamily: fontFamily(el.font || style.font) }}>
            <option value="">خط البطاقة ({FONTS[style.font].name})</option>
            {FONT_KEYS.map((k) => <option key={k} value={k} style={{ fontFamily: fontFamily(k) }}>{FONTS[k].name}: {FONTS[k].kind}</option>)}
          </select>
          <Range label="الحجم" value={el.size} min={1.5} max={14} onChange={(v) => up({ size: v })} />
          <Seg label="السماكة" value={el.weight} onChange={(v) => up({ weight: v })} options={[[300, 'رفيع'], [400, 'عادي'], [600, 'متوسط'], [800, 'عريض']]} />
          <Seg label="المحاذاة" value={el.align} onChange={(v) => up({ align: v })} options={[['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']]} />
          <span className="label">لون النص</span><ColorPick value={el.color} onChange={(v) => up({ color: v })} style={style} />
          {(el.type === 'field' || el.type === 'list' || el.type === 'progress') && <><span className="label">لون العنوان</span><ColorPick value={el.labelColor} onChange={(v) => up({ labelColor: v })} style={style} /></>}
          <Range label="تباعد الحروف (للأرقام والإنجليزي)" value={el.track} min={0} max={0.5} step={0.01} onChange={(v) => up({ track: v })} />
        </div>
      )}
      {['line', 'nfc', 'ornament', 'logo'].includes(el.type) && el.type !== 'logo' && <><span className="label">اللون</span><ColorPick value={el.color} onChange={(v) => up({ color: v })} style={style} /></>}
      {el.type === 'logo' && <Seg label="المحاذاة" value={el.align} onChange={(v) => up({ align: v })} options={[['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']]} />}

      {!['line', 'chip', 'nfc', 'ornament'].includes(el.type) && (
        <div className="cv-group">
          <span className="cv-group-t">الصندوق حوله</span>
          <div className="box-pick">{Object.entries(BOX_STYLES).map(([k, l]) => <button key={k} type="button" className={'box-opt b-' + k + (el.box === k ? ' on' : '')} onClick={() => up({ box: k })}>{l}</button>)}</div>
          {el.box !== 'none' && <><span className="label">لون الصندوق</span><ColorPick value={el.boxColor} onChange={(v) => up({ boxColor: v })} style={style} /></>}
          {(el.box !== 'none' || el.type === 'stamps' || el.type === 'image') && <Range label="استدارة الزوايا" value={el.radius} min={0} max={20} step={0.5} onChange={(v) => up({ radius: v })} />}
        </div>
      )}
      <div className="cv-group">
        <span className="cv-group-t">المكان والحجم</span>
        <div className="grid-4 cv-xywh">
          {[['x', 'أفقي'], ['y', 'عمودي'], ['w', 'العرض'], ['h', 'الارتفاع']].map(([k, l]) => <label key={k}><span className="hint">{l}</span><input className="input ltr num" type="number" step="0.5" value={el[k]} onChange={(e) => up({ [k]: Number(e.target.value) })} /></label>)}
        </div>
        <Range label="الشفافية" value={el.opacity} min={0.1} max={1} step={0.05} onChange={(v) => up({ opacity: v })} />
      </div>
    </div>
  );
}

/**
 * The free layout editor: drag any element anywhere on the front or the back, resize it, style it,
 * put it in a box. Changes go to design.canvas.
 */
export default function LayoutEditor({ design, setCanvas, style, card, merchant, tiers, tierTab, setTierTab }) {
  const toast = useToast();
  const canvas = design.canvas;
  const [side, setSide] = useState('front');
  const [sel, setSel] = useState(null);
  const [showPresets, setShowPresets] = useState(!canvas.on);
  const past = useRef([]), future = useRef([]), last = useRef({ key: null, t: 0 });
  const H = CANVAS_SHAPES[canvas.shape].h;
  const width = canvas.shape === 'card' ? 560 : 400;
  const fit = typeof window !== 'undefined' ? Math.min(width, window.innerWidth - 56) : width;
  const labels = useMemo(() => ({ ...Object.fromEntries(Object.entries(FIELD_DEFS).map(([k, v]) => [k, v.label])), ...Object.fromEntries(design.fields.custom.map((c) => [c.id, c.label])) }), [design.fields.custom]);
  const fieldOptions = useMemo(() => [...Object.entries(FIELD_DEFS).map(([k, v]) => [k, v.label + (v.info ? ' (معلومات المحل)' : '')]), ...design.fields.custom.map((c) => [c.id, c.label + ' (حقلك)'])], [design.fields.custom]);
  const customIds = useMemo(() => new Set(design.fields.custom.map((c) => c.id)), [design.fields.custom]);

  const push = (key) => {
    const now = Date.now();
    if (key && key === last.current.key && now - last.current.t < 900) { last.current.t = now; return; }
    past.current.push(canvas); if (past.current.length > 60) past.current.shift(); future.current = [];
    last.current = { key, t: now };
  };
  const apply = (next, key) => { push(key); setCanvas(next); };
  const updateEl = useCallback((id, patch, key) => {
    const next = { ...canvas, [side]: canvas[side].map((e) => (e.id === id ? cleanElement({ ...e, ...patch }, customIds) || e : e)) };
    if (key) push(key);
    setCanvas(next);
  }, [canvas, side, customIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const undo = () => { if (!past.current.length) return; future.current.push(canvas); setCanvas(past.current.pop()); last.current = { key: null, t: 0 }; };
  const redo = () => { if (!future.current.length) return; past.current.push(canvas); setCanvas(future.current.pop()); };

  const selected = canvas[side].find((e) => e.id === sel) || null;
  const add = (type, extra = {}) => {
    const d = EL_TYPES[type];
    const base = { id: newId(), type, x: (100 - d.w) / 2, y: Math.max(4, (H - d.h) / 2), w: d.w, h: d.h, ...extra };
    if (type === 'field' && !base.field) base.field = 'name';
    if (type === 'list') { base.fields = ['hours', 'phone', 'instagram']; base.box = 'glass'; base.size = 3; }
    if (type === 'box') base.box = 'soft';
    if (type === 'level') { base.box = 'pill'; base.boxColor = 'accent'; base.color = 'bg'; base.align = 'center'; base.size = 3; base.weight = 600; }
    if (type === 'line') base.color = 'accent';
    if (type === 'title') { base.size = 4.6; base.weight = 600; }
    const el = cleanElement(base, customIds);
    apply({ ...canvas, [side]: [...canvas[side], el] });
    setSel(el.id);
  };
  const remove = (id) => { apply({ ...canvas, [side]: canvas[side].filter((e) => e.id !== id) }); setSel(null); };
  const duplicate = (id) => { const e = canvas[side].find((x) => x.id === id); if (!e) return; const c = { ...e, id: newId(), x: e.x + 3, y: e.y + 3 }; apply({ ...canvas, [side]: [...canvas[side], c] }); setSel(c.id); };
  const reorder = (id, dir) => {
    const arr = [...canvas[side]], i = arr.findIndex((e) => e.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]]; apply({ ...canvas, [side]: arr });
  };
  const toOther = (id) => {
    const other = side === 'front' ? 'back' : 'front', e = canvas[side].find((x) => x.id === id);
    apply({ ...canvas, [side]: canvas[side].filter((x) => x.id !== id), [other]: [...canvas[other], e] });
    setSide(other); toast(side === 'front' ? 'نُقل إلى خلف البطاقة' : 'نُقل إلى وجه البطاقة');
  };
  const usePreset = (key) => {
    const has = canvas.front.length + canvas.back.length > 0;
    if (has && canvas.on && !window.confirm('استبدال تخطيطك الحالي بهذا التخطيط؟ يمكنك التراجع بعدها.')) return;
    const L = presetLayout(key, design.fields);
    apply({ on: true, shape: L.shape, front: L.front.map((e) => cleanElement(e, customIds)).filter(Boolean), back: L.back.map((e) => cleanElement(e, customIds)).filter(Boolean) });
    setShowPresets(false); setSel(null); setSide('front');
  };
  const turnOn = (on) => {
    if (on && !canvas.front.length) { usePreset('classic'); return; }
    apply({ ...canvas, on });
  };

  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (!selected) return;
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(selected.id); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !selected.locked) { e.preventDefault(); remove(selected.id); return; }
      if (e.key === 'Escape') { setSel(null); return; }
      const st = e.shiftKey ? 5 : 0.5;
      const mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (mv && !selected.locked) { e.preventDefault(); updateEl(selected.id, { x: selected.x + mv[0], y: selected.y + mv[1] }, 'nudge' + selected.id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cardEl = <CardCanvas merchant={merchant} style={style} design={{ ...design, canvas }} card={card} width={fit} side={side} branches={[{ name: 'الفرع الرئيسي', address: 'مسقط' }]} link={window.location.origin + '/c/…'} edit />;

  return (
    <div className="cv-editor">
      <div className="cv-toolbar">
        <div className="row" style={{ gap: 10 }}><Switch checked={canvas.on} onChange={turnOn} label="التخطيط الحر" /><b>التخطيط الحر</b><span className="hint">{canvas.on ? 'العملاء يرون هذا التخطيط' : 'متوقف: العملاء يرون التخطيط العادي'}</span></div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Seg label="الوجه" value={side} onChange={(v) => { setSide(v); setSel(null); }} options={[['front', 'الوجه'], ['back', 'الخلف']]} />
          <Seg label="الشكل" value={canvas.shape} onChange={(v) => apply({ ...canvas, shape: v })} options={[['pass', 'طولية'], ['card', 'عرضية']]} />
          <select className="select" style={{ height: 38, width: 'auto' }} aria-label="معاينة مستوى" value={tierTab} onChange={(e) => setTierTab(e.target.value)}>{tiers.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}</select>
          <button className="icon-btn" title="تراجع (Ctrl+Z)" aria-label="تراجع" onClick={undo} disabled={!past.current.length}><Icon name="undo" size={18} /></button>
          <button className="icon-btn" title="إعادة" aria-label="إعادة" onClick={redo} disabled={!future.current.length}><Icon name="redo" size={18} /></button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowPresets(!showPresets)}><Icon name="grid" size={16} />تخطيطات جاهزة</button>
        </div>
      </div>

      {showPresets && (
        <div className="cv-presets">
          {Object.entries(LAYOUT_PRESETS).map(([k, v]) => {
            const L = presetLayout(k, design.fields);
            const c = { on: true, shape: L.shape, front: L.front.map((e) => cleanElement(e, customIds)).filter(Boolean), back: [] };
            return (
              <button key={k} type="button" className="cv-preset" onClick={() => usePreset(k)}>
                <div style={{ pointerEvents: 'none' }}><CardCanvas merchant={merchant} style={style} design={{ ...design, canvas: c }} card={card} width={v.shape === 'card' ? 200 : 130} shadow={false} /></div>
                <span>{v.name}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="cv-body">
        <aside className="cv-panel">
          <div className="cv-group">
            <span className="cv-group-t">أضف إلى {side === 'front' ? 'الوجه' : 'الخلف'}</span>
            <div className="cv-add">{ADDABLE.map((t) => <button key={t} type="button" onClick={() => add(t)}><Icon name="plus" size={14} />{EL_TYPES[t].name}</button>)}</div>
            <select className="select" aria-label="أضف حقلاً" value="" onChange={(e) => e.target.value && add('field', { field: e.target.value })}>
              <option value="">+ أضف حقلاً محدداً…</option>
              {fieldOptions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          {selected ? (
            <div className="cv-group">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b>{elName(selected, labels)}</b>
                <div className="row" style={{ gap: 4 }}>
                  <button className="icon-btn sm" title="نسخة" aria-label="نسخة" onClick={() => duplicate(selected.id)}><Icon name="copy" size={15} /></button>
                  <button className="icon-btn sm" title={side === 'front' ? 'انقل للخلف' : 'انقل للوجه'} aria-label="انقل للجهة الأخرى" onClick={() => toOther(selected.id)}><Icon name="flip" size={15} /></button>
                  <button className="icon-btn sm" title="إلى الأمام" aria-label="إلى الأمام" onClick={() => reorder(selected.id, 1)}><Icon name="up" size={15} /></button>
                  <button className="icon-btn sm" title="إلى الخلف" aria-label="إلى الخلف" onClick={() => reorder(selected.id, -1)}><Icon name="down" size={15} /></button>
                  <button className="icon-btn sm" title={selected.hidden ? 'أظهر' : 'أخفِ'} aria-label="إخفاء" onClick={() => updateEl(selected.id, { hidden: !selected.hidden }, 'h')}><Icon name={selected.hidden ? 'eyeOff' : 'eye'} size={15} /></button>
                  <button className="icon-btn sm" title={selected.locked ? 'فك القفل' : 'اقفل مكانه'} aria-label="قفل" aria-pressed={selected.locked} onClick={() => updateEl(selected.id, { locked: !selected.locked }, 'lk')}><Icon name={selected.locked ? 'lock' : 'unlock'} size={15} /></button>
                  <button className="icon-btn sm danger" title="احذف (Delete)" aria-label="احذف" disabled={selected.locked} onClick={() => remove(selected.id)}><Icon name="trash" size={15} /></button>
                </div>
              </div>
              {!selected.locked && (
                <div className="cv-align">
                  <button type="button" title="وسط أفقي" onClick={() => updateEl(selected.id, { x: (100 - selected.w) / 2 }, 'al')}><Icon name="alignC" size={15} />توسيط أفقي</button>
                  <button type="button" title="وسط عمودي" onClick={() => updateEl(selected.id, { y: (H - selected.h) / 2 }, 'al')}><Icon name="alignM" size={15} />توسيط عمودي</button>
                  <button type="button" title="ملء العرض" onClick={() => updateEl(selected.id, { x: 6, w: 88 }, 'al')}>↔ بعرض البطاقة</button>
                  <button type="button" title="تدوير" onClick={() => updateEl(selected.id, { rot: selected.rot ? 0 : -90 }, 'al')}><Icon name="rotate" size={15} />{selected.rot ? 'بدون تدوير' : 'تدوير 90°'}</button>
                </div>
              )}
              <Props el={selected} up={(patch) => updateEl(selected.id, patch, 'p' + selected.id + Object.keys(patch).join())} style={style} design={design} side={side} labels={labels} fieldOptions={fieldOptions} />
            </div>
          ) : <p className="hint" style={{ padding: '0 4px' }}>اضغط أي عنصر على البطاقة لتحريكه وتعديله. اسحب الزوايا لتغيير الحجم، والدائرة العلوية للتدوير. اضغط العنصر المحدد مرة أخرى لاختيار ما تحته، واضغط Alt أثناء السحب لإيقاف المحاذاة التلقائية. اقفل العناصر الثابتة (كالخلفية) حتى لا تتحرك بالخطأ.</p>}
          <div className="cv-group">
            <span className="cv-group-t"><Icon name="layers" size={15} /> طبقات {side === 'front' ? 'الوجه' : 'الخلف'}</span>
            <ol className="cv-layers">
              {[...canvas[side]].reverse().map((el) => (
                <li key={el.id} className={sel === el.id ? 'on' : ''}>
                  <button type="button" onClick={() => setSel(el.id)}>{elName(el, labels)}</button>
                  <button type="button" className="icon-btn sm" aria-label={el.locked ? 'فك القفل' : 'اقفل'} onClick={() => updateEl(el.id, { locked: !el.locked }, 'lk')}><Icon name={el.locked ? 'lock' : 'unlock'} size={14} /></button>
                  <button type="button" className="icon-btn sm" aria-label={el.hidden ? 'أظهر' : 'أخفِ'} onClick={() => updateEl(el.id, { hidden: !el.hidden }, 'h')}><Icon name={el.hidden ? 'eyeOff' : 'eye'} size={14} /></button>
                </li>
              ))}
            </ol>
          </div>
        </aside>
        <div className="cv-stage-wrap">
          <Stage canvas={canvas} side={side} sel={sel} setSel={setSel} H={H} width={fit}
            onStart={() => push(null)} onChange={(id, patch) => updateEl(id, patch)}>
            {cardEl}
          </Stage>
          <p className="hint" style={{ textAlign: 'center' }}>محفظة Apple وGoogle تفرض ترتيباً ثابتاً للحقول وخطّها الخاص؛ التخطيط الحر يظهر في بطاقة العميل على الرابط، وخامة البطاقة وأختامها تظهر في المحفظة أيضاً.</p>
        </div>
      </div>
    </div>
  );
}
