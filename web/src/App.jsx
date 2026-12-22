import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import { Spinner } from './ui.jsx';
import Landing from './pages/Landing.jsx';
import { Login, JoinRequest, ForcePasswordScreen } from './pages/Auth.jsx';
import ConsoleLayout from './pages/console/Layout.jsx';
import Home from './pages/console/Home.jsx';
import Customers from './pages/console/Customers.jsx';
import Reviews from './pages/console/Reviews.jsx';
import Rewards from './pages/console/Rewards.jsx';
import Automations from './pages/console/Automations.jsx';
import Poster from './pages/console/Poster.jsx';
import Activity from './pages/console/Activity.jsx';
import Reports from './pages/console/Reports.jsx';
import Offers from './pages/console/Offers.jsx';
import CardStudio from './pages/console/CardStudio.jsx';
import Team from './pages/console/Team.jsx';
import Settings from './pages/console/Settings.jsx';
import Cashier from './pages/staff/Cashier.jsx';
import Join from './pages/public/Join.jsx';
import CardPage from './pages/public/CardPage.jsx';
import Admin, { AdminLogin, AdminSetup } from './pages/admin/Admin.jsx';
import { LANG, chosenLang, setLang } from './i18n.js';

const SessionCtx = createContext(null);
export const useSession = () => useContext(SessionCtx);

export default function App() {
  const [me, setMe] = useState(undefined);
  const refresh = useCallback(async () => {
    try {
      const r = await api.get('/api/auth/me');
      // a shop that works in English opens in English until its people pick a language themselves
      if (r?.merchant?.lang && r.merchant.lang !== LANG && !chosenLang()) return setLang(r.merchant.lang);
      setMe(r);
    } catch { setMe({ user: null }); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const logout = async () => { await api.post('/api/auth/logout'); await refresh(); };

  return (
    <SessionCtx.Provider value={{ me, refresh, logout }}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Navigate to="/join-request" replace />} />
        <Route path="/join-request" element={<JoinRequest />} />
        <Route path="/app" element={<RequireUser><ConsoleLayout /></RequireUser>}>
          <Route index element={<Home />} />
          <Route path="customers" element={<Customers />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="rewards" element={<Rewards />} />
          <Route path="automations" element={<Automations />} />
          <Route path="poster" element={<Poster />} />
          <Route path="activity" element={<Activity />} />
          <Route path="reports" element={<Reports />} />
          <Route path="offers" element={<Offers />} />
          <Route path="card" element={<CardStudio />} />
          <Route path="team" element={<Team />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="/staff" element={<Cashier />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/setup" element={<AdminSetup />} />
        <Route path="/j/:slug" element={<Join />} />
        <Route path="/c/:token" element={<CardPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SessionCtx.Provider>
  );
}

function RequireUser({ children }) {
  const { me } = useSession();
  if (me === undefined) return <Spinner />;
  if (!me.user) return <Navigate to="/login" replace />;
  if (me.user.kind !== 'user') return <Navigate to="/staff" replace />;
  if (me.user.mustChange) return <ForcePasswordScreen who="user" />;
  return children;
}
