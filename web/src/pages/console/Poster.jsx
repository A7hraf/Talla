import { useState } from 'react';
import { useConsole } from './Layout.jsx';
import { Field, Icon, Spinner } from '../../ui.jsx';
import WalletPass, { consoleCard } from '../../components/WalletPass.jsx';

/** A printable counter poster: QR to join, the card, and three steps. */
export default function Poster() {
  const { merchant, program } = useConsole();
  const [size, setSize] = useState('a5');
  const [headline, setHeadline] = useState('');
  if (!merchant || !program) return <Spinner />;
  const cc = consoleCard(merchant, program);
  const st = cc.style;
  const title = headline || 'اجمع ' + program.stamps_required + ' طلّات واحصل على ' + program.reward_text;
  const card = { name: 'اسمك هنا', code: 'TALLA1', stamps: Math.round(program.stamps_required * 0.7), stampsRequired: program.stamps_required, rewards: 0, stripIndex: 7, points: 120, tierName: 'عادي' };
  return (
    <>
      <div className="page-head no-print">
        <div><h1>ملصق الكاونتر</h1><p className="muted">اطبعه وضعه بجانب الكاشير. العميل يمسح الرمز وينضم في ثوانٍ.</p></div>
        <button className="btn btn-primary btn-lg" onClick={() => window.print()}><Icon name="download" />اطبع</button>
      </div>
      <div className="row no-print" style={{ gap: 14, marginBottom: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="المقاس" id="ps"><select id="ps" className="select" value={size} onChange={(e) => setSize(e.target.value)}><option value="a5">A5 (للكاونتر)</option><option value="a4">A4 (للحائط)</option></select></Field>
        <div style={{ flex: '1 1 360px' }}><Field label="العنوان" id="ph"><input id="ph" className="input" placeholder={title} value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={60} /></Field></div>
      </div>
      <div className={'poster ' + size} style={{ '--pbg': st.bg, '--pfg': st.fg, '--plb': st.label }}>
        <div className="poster-top">
          {cc.merchant.logoUrl ? <img src={cc.merchant.logoUrl} alt="" className="poster-logo" /> : <span className="poster-badge" style={{ background: merchant.logo_color }}>{merchant.logo_letter}</span>}
          <b>{cc.merchant.logoText || merchant.name}</b>
        </div>
        <h1 className="poster-h">{title}</h1>
        <div className="poster-mid">
          <div className="poster-qr"><img src={'/api/public/join-qr/' + merchant.slug + '.svg'} alt="رمز الانضمام" /><span>امسح بكاميرا جوالك</span></div>
          <div className="poster-card"><WalletPass {...cc} card={card} width={250} hideQr /></div>
        </div>
        <ol className="poster-steps">
          <li><b>1</b>امسح الرمز</li><li><b>2</b>اكتب اسمك ورقمك</li><li><b>3</b>أظهر بطاقتك في كل زيارة</li>
        </ol>
        <div className="poster-foot">بطاقة في Apple Wallet وGoogle Wallet · بدون تطبيق · <span className="ltr">{window.location.host}/j/{merchant.slug}</span></div>
      </div>
    </>
  );
}
