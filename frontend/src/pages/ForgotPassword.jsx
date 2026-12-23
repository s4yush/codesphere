import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import PublicShell from '../components/PublicShell';
import { useMeta } from '../hooks/useMeta';

export default function ForgotPassword() {
  useMeta('Reset your password', 'Request a link to reset your CodeSphere password.', { noindex: true });
  const startedAt = useRef(Date.now());
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api.forgotPassword({ email: email.trim(), website, startedAt: startedAt.current });
      setMessage(data.message);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicShell>
      <form className="glass authcard" onSubmit={submit}>
        <h1>Reset your password</h1>
        <p className="note">Enter your account email. If it exists, we send a link that works for one hour.</p>
        <div className="hp" aria-hidden="true">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>
        <label className="fl2">
          Email
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required maxLength={254} />
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {message && <p className="ok" role="status">{message}</p>}
        <button className="btn2 primary block" type="submit" disabled={busy || Boolean(message)}>
          {busy ? 'Please wait...' : 'Send reset link'}
        </button>
        <p className="note">
          <Link to="/login">Back to log in</Link>
        </p>
      </form>
    </PublicShell>
  );
}
