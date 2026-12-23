import { Link } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import { useMeta } from '../hooks/useMeta';

export default function NotFound() {
  useMeta('Page not found', 'The page you are looking for does not exist.', { noindex: true });
  return (
    <PublicShell>
      <section className="glass authcard">
        <h1>Page not found</h1>
        <p className="note">The page you are looking for does not exist or has moved.</p>
        <Link className="btn2 primary" to="/">
          Back to CodeSphere
        </Link>
      </section>
    </PublicShell>
  );
}
