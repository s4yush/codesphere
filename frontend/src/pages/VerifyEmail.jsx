import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import PublicShell from '../components/PublicShell';
import { useMeta } from '../hooks/useMeta';

export default function VerifyEmail() {
  useMeta('Verify your email', 'Confirm your CodeSphere email address.', { noindex: true });
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState({ status: 'working', message: '' });

  useEffect(() => {
    if (!token) {
      setState({ status: 'error', message: 'This link is missing its token.' });
      return;
    }
    api
      .verifyEmail(token)
      .then(() => setState({ status: 'ok', message: '' }))
      .catch((e) => setState({ status: 'error', message: e.message }));
  }, [token]);

  return (
    <PublicShell>
      <section className="glass authcard">
        <h1>Email verification</h1>
        {state.status === 'working' && <p className="note">Checking your link...</p>}
        {state.status === 'ok' && <p className="ok" role="status">Your email address is verified.</p>}
        {state.status === 'error' && <p className="err" role="alert">{state.message}</p>}
        <Link className="btn2 primary" to="/dashboard">
          Continue
        </Link>
      </section>
    </PublicShell>
  );
}
