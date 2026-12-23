import { Link } from 'react-router-dom';
import { setConsent } from '../utils/consent';

export default function Footer() {
  return (
    <footer className="foot">
      <span>CodeSphere {new Date().getFullYear()}</span>
      <Link to="/problems">Problems</Link>
      <Link to="/leaderboard">Leaderboard</Link>
      <Link to="/privacy">Privacy Policy</Link>
      <Link to="/terms">Terms</Link>
      <button type="button" onClick={() => setConsent(null)}>
        Cookie settings
      </button>
    </footer>
  );
}
