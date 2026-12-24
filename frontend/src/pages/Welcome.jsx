import { useNavigate, useSearchParams } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import UsernameForm from '../components/settings/UsernameForm';
import { useMeta } from '../hooks/useMeta';

// First page after signing up with Google. The other pages for members open once a name is chosen.
export default function Welcome() {
  useMeta('Welcome', null, { noindex: true });
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '';
  const go = () => navigate(/^\/(?![/\\])/.test(next) ? next : '/dashboard', { replace: true });

  return (
    <PublicShell>
      <section className="glass authcard">
        <h1>Welcome to CodeSphere</h1>
        <p className="note">Choose a username. Other people see it on the leaderboard, in discussions and on your profile.</p>
        <UsernameForm label="Continue" onSaved={go} />
      </section>
    </PublicShell>
  );
}
