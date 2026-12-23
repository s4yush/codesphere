import { useMeta } from '../hooks/useMeta';
import { Link, useLocation } from 'react-router-dom';
import { capitalize } from '../utils/format';

export default function ComingSoon() {
  useMeta('Not available yet');
  const { pathname } = useLocation();
  return (
    <section className="glass panel">
      <h1>{capitalize(pathname.replace('/', ''))}</h1>
      <p className="note">This section is not available yet.</p>
      <Link className="btn2" to="/problems">
        Browse problems
      </Link>
    </section>
  );
}
