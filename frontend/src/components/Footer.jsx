import { APP } from '#native';
import { Link } from 'react-router-dom';
import { setConsent } from '../utils/consent';
import { SUPPORT } from '../pages/legalContent';

export default function Footer() {
  // The app has these links in Settings.
  if (APP) return null;
  return (
    <footer className="foot">
      <span>CodeSphere {new Date().getFullYear()}</span>
      <Link to="/problems">Problems</Link>
      <Link to="/leaderboard">Leaderboard</Link>
      <Link to="/app">Get the app</Link>
      <Link to="/privacy">Privacy Policy</Link>
      <Link to="/terms">Terms</Link>
      <a href={SUPPORT}>Help</a>
      <button type="button" onClick={() => setConsent(null)}>
        Cookie settings
      </button>
    </footer>
  );
}
