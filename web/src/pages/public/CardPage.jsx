import { useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { ErrorBox, Logo, Spinner, useLoad, useToast } from '../../ui.jsx';
import WalletPass from '../../components/WalletPass.jsx';
import { n, omr, TX_LABEL, date } from '../../fmt.js';

export default function CardPage() {
  const { token } = useParams();
  const toast = useToast();
  const d = useLoad(() => api.get('/api/public/card/' + token), [token]);
  if (d.error) return <div className="public"><div className="wrap"><ErrorBox text={d.error} /></div></div>;
  if (!d.data) return <Spinner />;
  const { merchant, card, theme, color, history, wallet } = d.data;
  const toWallet = async (kind) => {
    if (!wallet[kind]) { toast('إضافة البطاقة إلى ' + (kind === 'apple' ? 'Apple Wallet' : 'Google Wallet') + ' ستتوفر قريباً. احفظ هذه الصفحة في الشاشة الرئيسية الآن.'); return; }
    window.location.href = '/api/public/wallet/' + kind + '/' + token;
  };
  const remaining = card.stampsRequired - card.stamps;
  return (
    <div className="public">
      <div className="wrap">
        <div className="center"><WalletPass merchant={merchant} theme={theme} color={color} card={card} width={380} qrSrc={'/api/public/card/' + token + '/qr.svg'} /></div>
        <div className="grid-2">
          <button className="btn btn-primary" onClick={() => toWallet('apple')}>أضف إلى Apple Wallet</button>
          <button className="btn btn-soft" onClick={() => toWallet('google')}>أضف إلى Google Wallet</button>
        </div>
        <section className={'tile ' + (card.rewards ? 'tile-butter' : 'tile-mint')} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {card.rewards > 0 ? (
            <><h2>{card.rewardText} جاهزة!</h2><p>أظهر هذه البطاقة للكاشير في زيارتك القادمة.</p></>
          ) : (
            <><h2>باقي {remaining} {remaining === 1 ? 'طلّة' : 'طلّات'}</h2><p style={{ color: 'var(--ink-2)' }}>وتحصل على {card.rewardText}. أظهر رمز QR للكاشير في كل زيارة.</p></>
          )}
          <div className="row num" style={{ gap: 20, marginTop: 8, flexWrap: 'wrap' }}>
            <div><div className="display" style={{ fontWeight: 800, fontSize: 24, whiteSpace: 'nowrap' }}>{n(card.points)}</div><div className="hint">نقطة · {omr(card.pointsValueOmr)}</div></div>
            <div><div className="display" style={{ fontWeight: 800, fontSize: 24, whiteSpace: 'nowrap' }}>{card.tierName}</div><div className="hint">فئتك</div></div>
            {card.cashback > 0 && <div><div className="display" style={{ fontWeight: 800, fontSize: 24, whiteSpace: 'nowrap' }}>{omr(card.cashback)}</div><div className="hint">كاش باك</div></div>}
          </div>
          {card.nextTier && <p className="hint num" style={{ marginTop: 6 }}>باقي {n(card.nextTier.remaining)} نقطة للوصول إلى {card.nextTier.name}، وتكسب نقاطاً أكثر على كل فاتورة.</p>}
        </section>
        <section className="tile">
          <h3 style={{ marginBottom: 6 }}>زياراتك</h3>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {history.map((t, i) => <li key={i} className="row num" style={{ justifyContent: 'space-between', padding: '9px 0', borderTop: '1px solid #EDF2F1' }}><span>{TX_LABEL[t.type]}{t.amount_omr ? ' · ' + omr(t.amount_omr) : ''}</span><span className="hint">{date(t.created_at)}</span></li>)}
          </ol>
        </section>
        <p className="hint" style={{ textAlign: 'center' }}>نصيحة: من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية» لتكون بطاقتك دائماً قريبة.</p>
        <div className="row hint" style={{ justifyContent: 'center', gap: 8 }}><Logo size={22} />مدعوم من طلّة</div>
      </div>
    </div>
  );
}
