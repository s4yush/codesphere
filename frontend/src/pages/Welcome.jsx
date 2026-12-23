import { useNavigate, useSearchParams } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import UsernameForm from '../components/settings/UsernameForm';
import { useMeta } from '../hooks/useMeta';

// First page after signing up with Google, where the site has only given the account a random name.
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
        <p className="note">Your account is ready. Choose the name other people will see.</p>
        <UsernameForm label="Continue" onSaved={go} />
        <div>
          <button className="linkbtn" type="button" onClick={go}>
            Keep this name for now
          </button>
        </div>
      </section>
    </PublicShell>
  );
}
