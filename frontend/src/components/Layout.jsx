import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { useMeta } from '../hooks/useMeta';
import { read, write } from '../utils/storage';
import ErrorBoundary from './ErrorBoundary';
import Footer from './Footer';
import Navbar from './Navbar';
import Sidebar, { Dock } from './Sidebar';
import Skeleton from './Skeleton';
import SvgDefs from './SvgDefs';

export default function Layout() {
  const { pathname } = useLocation();
  const how = useNavigationType();
  const [mini, setMini] = useState(() => read('cs_menu', false) === true);
  useMeta(null, null, { noindex: pathname !== '/problems' && pathname !== '/leaderboard' });

  // A page opened by a link starts at the top. For Back, the browser restores the position.
  useEffect(() => {
    if (how !== 'POP') window.scrollTo(0, 0);
  }, [pathname, how]);

  const fold = () => {
    write('cs_menu', !mini);
    setMini(!mini);
  };

  return (
    <div className={`app${mini ? ' mini' : ''}`}>
      <SvgDefs />
      <Sidebar mini={mini} onFold={fold} />
      <main>
        <Navbar />
        <div id="view">
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<Skeleton rows={6} tall />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
        <Footer />
      </main>
      <Dock />
    </div>
  );
}
