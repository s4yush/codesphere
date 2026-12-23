import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Loader from '../components/Loader';
import PublicShell from '../components/PublicShell';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../hooks/useMeta';

export default function AuthForm({ mode }) {
  const register = mode === 'register';
  const { user, loading, login, register: signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const startedAt = useRef(Date.now());
  const [values, setValues] = useState({ username: '', email: '', identifier: '', password: '', website: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const destination = location.state?.from || '/dashboard';

  useMeta(register ? 'Create your account' : 'Log in', register ? 'Create a CodeSphere account to practice coding problems.' : 'Log in to CodeSphere.');

  if (loading) return <Loader />;
  if (user) return <Navigate to={destination} replace />;

  const set = (key) => (event) => setValues((v) => ({ ...v, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (register && values.password.toLowerCase() === values.username.toLowerCase()) {
      setError('Password must not match your username.');
      return;
    }
    setBusy(true);
    try {
      if (register) {
        // The server rejects sign-ups sent within 3 seconds, which autofill can beat.
        const wait = 3300 - (Date.now() - startedAt.current);
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        await signUp({ username: values.username.trim(), email: values.email.trim(), password: values.password, website: values.website, startedAt: startedAt.current });
      } else {
        await login({ identifier: values.identifier.trim(), password: values.password, website: values.website, startedAt: startedAt.current });
      }
      navigate(destination, { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicShell>
      <form className="glass authcard" onSubmit={submit}>
        <h1>{register ? 'Create your account' : 'Log in'}</h1>
        <p className="note">{register ? 'Start practicing DSA, languages and problem solving.' : 'Welcome back to CodeSphere.'}</p>
        <div className="hp" aria-hidden="true">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} />
          </label>
        </div>
        {register ? (
          <>
            <label className="fl2">
              Username
              <input className="field" value={values.username} onChange={set('username')} autoComplete="username" required pattern="[A-Za-z0-9_]{3,32}" title="3 to 32 letters, numbers or underscores" maxLength={32} />
            </label>
            <label className="fl2">
              Email
              <input className="field" type="email" value={values.email} onChange={set('email')} autoComplete="email" required maxLength={254} />
            </label>
          </>
        ) : (
          <label className="fl2">
            Email or username
            <input className="field" value={values.identifier} onChange={set('identifier')} autoComplete="username" required maxLength={254} />
          </label>
        )}
        <label className="fl2">
          Password
          <input className="field" type="password" value={values.password} onChange={set('password')} autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 10 : 1} maxLength={72} />
          {register && <span className="hint">At least 10 characters. Avoid common passwords.</span>}
        </label>
        {!register && (
          <p className="note small">
            <Link to="/forgot-password">Forgot your password?</Link>
          </p>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button className="btn2 primary block" type="submit" disabled={busy}>
          {busy ? 'Please wait...' : register ? 'Create account' : 'Log in'}
        </button>
        {register && (
          <p className="note small">
            By creating an account you agree to the <Link to="/terms">Terms</Link> and the <Link to="/privacy">Privacy Policy</Link>.
          </p>
        )}
        <p className="note">
          {register ? 'Already have an account? ' : 'New to CodeSphere? '}
          <Link to={register ? '/login' : '/register'} state={location.state}>{register ? 'Log in' : 'Create an account'}</Link>
        </p>
      </form>
    </PublicShell>
  );
}
