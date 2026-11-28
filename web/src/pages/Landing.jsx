import { Link, Navigate } from 'react-router-dom';
import { useSession } from '../App.jsx';
import { Logo, Wordmark } from '../ui.jsx';

export default function Landing() {
  const { me } = useSession();
  if (me && me.user) return <Navigate to={me.user.kind === 'user' ? '/app' : '/staff'} replace />;
  return (
    <div style={{ minHeight: '100vh', padding: 20, display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 1240, margin: '0 auto' }}>
      <header className="row" style={{ justifyContent: 'space-between', padding: '6px 4px' }}>
        <div className="row" style={{ gap: 10 }}><Logo size={44} /><Wordmark size={32} /></div>
        <div className="row">
          <Link to="/staff" className="btn btn-ghost btn-sm">دخول الكاشير</Link>
          <Link to="/login" className="btn btn-soft btn-sm">تسجيل الدخول</Link>
        </div>
      </header>
      <section className="tile tile-mint" style={{ padding: '56px 48px', minHeight: 440, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ maxWidth: 560, position: 'relative', zIndex: 1 }}>
          <h1 style={{ fontSize: 60 }}>كل زيارة طلّة</h1>
          <p style={{ fontSize: 20, marginTop: 14, color: 'var(--ink-2)', lineHeight: 1.7 }}>بطاقة ولاء في Apple Wallet وGoogle Wallet لمحلك. أختام ونقاط وفئات وعروض، وتنبيه عندما يمرّ عميلك قرب فرعك.</p>
          <div className="row" style={{ marginTop: 28, flexWrap: 'wrap' }}>
            <Link to="/signup" className="btn btn-primary btn-lg">ابدأ مجاناً</Link>
            <Link to="/login" className="btn btn-soft btn-lg">عندي حساب</Link>
          </div>
        </div>
        <img className="tile-3d" src="/img/mascot.png" alt="" style={{ left: 60, top: 50, width: 220, transform: 'rotate(-10deg)' }} />
        <img className="tile-3d" src="/img/cards.png" alt="" style={{ left: 260, bottom: 40, width: 200 }} />
        <img className="tile-3d" src="/img/members.png" alt="" style={{ left: 40, bottom: 30, width: 190 }} />
      </section>
      <section className="bento">
        <Feature tint="tile-butter" img="gift" title="أختام ونقاط وكاش باك" text="10 أختام = مشروب مجاني، 1 ريال = 10 نقاط، واستبدال كامل أو جزئي." />
        <Feature tint="tile-blush" img="megaphone" title="عروض تعمل وحدها" text="نقاط مضاعفة في الأوقات الهادئة، ورسائل «اشتقنا لك» عبر واتساب." />
        <Feature tint="" img="store" title="فروع وفريق" text="كل كاشير برقم دخول، وتنبيه عند الأختام المشبوهة." />
      </section>
    </div>
  );
}

function Feature({ tint, img, title, text }) {
  return (
    <div className={'tile span-4 ' + tint} style={{ minHeight: 230 }}>
      <h2 style={{ maxWidth: 220 }}>{title}</h2>
      <p className="muted" style={{ marginTop: 8, maxWidth: 230, color: 'var(--ink-2)' }}>{text}</p>
      <img className="tile-3d" src={'/img/' + img + '.png'} alt="" style={{ left: 18, bottom: 14, width: 130 }} />
    </div>
  );
}
