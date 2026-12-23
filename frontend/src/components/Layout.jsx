import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { useMeta } from '../hooks/useMeta';
import { setConsent } from '../utils/consent';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import SvgDefs from './SvgDefs';

export default function Layout() {
  useMeta(null, null, { noindex: true });
  return (
    <>
      <SvgDefs />
      <Sidebar />
      <main>
        <Navbar />
        <div id="view">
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
