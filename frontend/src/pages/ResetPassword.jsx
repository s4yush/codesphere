import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import PublicShell from '../components/PublicShell';
import { useMeta } from '../hooks/useMeta';

export default function ResetPassword() {
  useMeta('Choose a new password', 'Set a new password for your CodeSphere account.', { noindex: true });
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.resetPassword({ token, password });
      setDone(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicShell>
      <form className="glass authcard" onSubmit={submit}>
        <h1>Choose a new password</h1>
        {done ? (
          <>
            <p className="ok" role="status">Your password was changed. You can log in now.</p>
            <Link className="btn2 primary" to="/login">
              Log in
            </Link>
          </>
        ) : (
          <>
            <label className="fl2">
              New password
              <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={10} maxLength={72} />
              <span className="hint">At least 10 characters. Avoid common passwords.</span>
            </label>
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
            <button className="btn2 primary block" type="submit" disabled={busy || !token}>
              {busy ? 'Please wait...' : 'Change password'}
            </button>
            {!token && <p className="err">This link is missing its token. Open the link from your email again.</p>}
          </>
        )}
      </form>
    </PublicShell>
  );
}
