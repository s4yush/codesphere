import { Suspense, useEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { useMeta } from '../hooks/useMeta';
import { setConsent } from '../utils/consent';
import ErrorBoundary from './ErrorBoundary';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import SvgDefs from './SvgDefs';

export default function Layout() {
  useMeta(null, null, { noindex: true });
  const { pathname } = useLocation();
  const how = useNavigationType();

  // A page opened by a link starts at the top. For Back, the browser restores the position.
  useEffect(() => {
    if (how !== 'POP') window.scrollTo(0, 0);
  }, [pathname, how]);

  return (
    <>
      <SvgDefs />
      <Sidebar />
      <main>
        <Navbar />
        <div id="view">
          <ErrorBoundary key={pathname}>
            <Suspense
              fallback={
                <div className="pagewait" role="status">
                  <div className="lbar wide">
                    <i />
                  </div>
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
        <footer className="wm">
          CodeSphere 2026
          <span className="pl">
            <button type="button" onClick={() => setConsent(null)}>
              Cookie settings
            </button>
          </span>
        </footer>
      </main>
    </>
  );
}
