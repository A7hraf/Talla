import { createContext, useContext } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useSession } from '../../App.jsx';
import { api } from '../../api.js';
import { Icon, Logo, MerchantBadge, useLoad } from '../../ui.jsx';

const ConsoleCtx = createContext(null);
export const useConsole = () => useContext(ConsoleCtx);

const NAV = [
  ['/app', 'home', 'الرئيسية', true],
  ['/app/customers', 'users', 'العملاء'],
  ['/app/reports', 'chart', 'التقارير'],
  ['/app/reviews', 'star', 'التقييمات'],
  ['/app/offers', 'mega', 'العروض'],
  ['/app/rewards', 'gift', 'المكافآت'],
  ['/app/automations', 'wa', 'الرسائل'],
  ['/app/card', 'card', 'البطاقة'],
  ['/app/team', 'store', 'الفروع'],
  ['/app/settings', 'gear', 'الإعدادات']
];

export default function ConsoleLayout() {
  const { me, logout } = useSession();
  const nav = useNavigate();
  const base = useLoad(() => api.get('/api/console/merchant'), []);
  const counts = useLoad(() => api.get('/api/console/customers?segment=at_risk&page=1'), []);
  const m = me.merchant;
  const atRisk = counts.data ? counts.data.counts.at_risk : 0;
  return (
    <ConsoleCtx.Provider value={{ merchant: base.data ? base.data.merchant : null, program: base.data ? base.data.program : null, reloadBase: base.reload }}>
      <div className="shell">
        <nav className="rail" aria-label="القائمة">
          <span className="rail-logo" style={{ marginBottom: 12 }}><Logo size={52} /></span>
          {NAV.map(([to, icon, label, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon name={icon} size={24} stroke={2} />
              <span>{label}</span>
              {to === '/app/customers' && atRisk > 0 && <span className="badge num" aria-label={atRisk + ' معرّضون للانقطاع'}>{atRisk}</span>}
            </NavLink>
          ))}
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <a href="/staff" title="شاشة الكاشير" aria-label="شاشة الكاشير" style={{ minHeight: 52 }}><Icon name="scan" size={24} /><span>الكاشير</span></a>
            <button className="icon-btn" title="تسجيل الخروج" aria-label="تسجيل الخروج" onClick={async () => { await logout(); nav('/login'); }}><Icon name="logout" size={20} /></button>
            <MerchantBadge letter={m.logo_letter} color={m.logo_color} size={46} radius="16px" />
          </div>
        </nav>
        <main className="main" id="main"><Outlet /></main>
      </div>
    </ConsoleCtx.Provider>
  );
}
