import { Link } from 'react-router-dom';
import { setConsent } from '../utils/consent';
import SvgDefs from './SvgDefs';
import { Logo } from './Graphics';

export default function PublicShell({ children, wide = false }) {
  return (
    <div className="pub">
      <SvgDefs />
      <header className="pubhead">
        <Link className="brand" to="/" aria-label="CodeSphere home">
          <Logo />
          <div className="bt">
            <b>CodeSphere</b>
            <small>Practice &bull; Learn &bull; Grow</small>
          </div>
        </Link>
      </header>
      <div className={wide ? 'pubbody wide' : 'pubbody'}>{children}</div>
      <footer className="wm">
        CodeSphere 2026
        <span className="pl">
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms and Conditions</Link>
          <button type="button" onClick={() => setConsent(null)}>
            Cookie settings
          </button>
        </span>
      </footer>
    </div>
  );
}
