import { useRef, useState } from 'react';
import { api } from '../../../api.js';
import { Icon, useToast } from '../../../ui.jsx';

/** Resize an image file in the browser, then upload it. Logos and stamps keep transparency (PNG). */
export async function uploadImage(file, kind) {
  const img = await new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
  const c = document.createElement('canvas');
  let w = img.naturalWidth, h = img.naturalHeight;
  const png = kind === 'logo' || kind === 'stamp' || kind === 'art';
  if (png) {
    const max = kind === 'stamp' ? 400 : kind === 'art' ? 900 : 600;
    const s = Math.min(1, max / w, (kind === 'stamp' ? 400 : kind === 'art' ? 900 : 300) / h); w = Math.round(w * s); h = Math.round(h * s);
    c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
  } else {
    c.width = 1125; c.height = 369; const ctx = c.getContext('2d');
    const s = Math.max(1125 / w, 369 / h); const dw = w * s, dh = h * s; ctx.drawImage(img, (1125 - dw) / 2, (369 - dh) / 2, dw, dh);
  }
  const dataUrl = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86);
  const r = await api.post('/api/console/assets', { kind, dataUrl });
  return r.asset.id;
}

export function ImagePick({ label, hint, kind, value, onChange, wide, square }) {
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
      {label && <span className="label">{label}</span>}
      <div className="row" style={{ gap: 10, alignItems: 'center' }}>
        <div className={'img-slot' + (wide ? ' wide' : '') + (square ? ' square' : '')}>{value ? <img src={'/api/public/asset/' + value} alt="" /> : <Icon name="plus" />}</div>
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

/** Several story pictures in order: first = empty card, last = reward. */
export function StoryUploader({ value = [], onChange }) {
  const toast = useToast();
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    const files = [...(e.target.files || [])].slice(0, 11 - value.length); e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    try { const ids = []; for (const f of files) ids.push(await uploadImage(f, 'story')); onChange([...value, ...ids].slice(0, 11)); toast('رُفعت ' + ids.length + ' صور'); }
    catch (x) { toast(x.message || 'تعذّر الرفع', 'err'); } finally { setBusy(false); }
  };
  const move = (i, d) => { const a = [...value]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
  return (
    <div className="story-up">
      <p className="hint">ارفع من 2 إلى 11 صورة أفقية بالترتيب: الأولى للبطاقة الفارغة والأخيرة للمكافأة. صور ثلاثية الأبعاد، أو صور منتجك، أو تصميمك من Canva. نوزّعها تلقائياً على تقدّم العميل.</p>
      <div className="story-list">
        {value.map((id, i) => (
          <div key={id + i} className="story-item">
            <img src={'/api/public/asset/' + id} alt={'صورة ' + (i + 1)} />
            <span className="num">{i === 0 ? 'البداية' : i === value.length - 1 ? 'المكافأة' : i + 1}</span>
            <div className="row" style={{ gap: 2 }}>
              <button type="button" className="icon-btn sm" aria-label="قدّم" onClick={() => move(i, -1)} disabled={i === 0}>›</button>
              <button type="button" className="icon-btn sm" aria-label="أخّر" onClick={() => move(i, 1)} disabled={i === value.length - 1}>‹</button>
              <button type="button" className="icon-btn sm" aria-label="احذف" onClick={() => onChange(value.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
            </div>
          </div>
        ))}
        {value.length < 11 && <button type="button" className="story-add" disabled={busy} onClick={() => ref.current.click()}><Icon name="plus" />{busy ? 'جارٍ الرفع…' : 'أضف صوراً'}</button>}
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={add} />
    </div>
  );
}

export function ColorInput({ label, value, onChange, id }) {
  return (
    <label className="color-in" htmlFor={id}>
      <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      <span><span className="label" style={{ display: 'block' }}>{label}</span><span className="hint ltr">{value}</span></span>
    </label>
  );
}

export function Chips({ options, value, onChange, names }) {
  return <div className="row" style={{ flexWrap: 'wrap' }}>{options.map((o) => <button key={o} type="button" className="chip-btn" aria-pressed={value === o} onClick={() => onChange(o)}>{names[o] || o}</button>)}</div>;
}
