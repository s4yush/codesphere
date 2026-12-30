import { APP } from '#native';
import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { getConsent, setConsent, subscribeConsent } from '../utils/consent';

export default function CookieBanner() {
  const consent = useSyncExternalStore(subscribeConsent, getConsent);
  if (consent || APP) return null;
  return (
    <div className="consent" role="dialog" aria-label="Cookie preferences">
      <p>
        We use one essential cookie to keep you signed in. With your permission we also count page views to see which pages are used. This uses no advertising and no
        personal data. Read the <Link to="/privacy">Privacy Policy</Link>.
      </p>
      <div className="actions">
        <button className="btn2 primary" type="button" onClick={() => setConsent('all')}>
          Accept analytics
        </button>
        <button className="btn2" type="button" onClick={() => setConsent('essential')}>
          Essential only
        </button>
      </div>
    </div>
  );
}
