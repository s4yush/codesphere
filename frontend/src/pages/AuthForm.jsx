import { APP, googleSignIn } from '#native';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import GoogleButton from '../components/GoogleButton';
import HumanCheck from '../components/HumanCheck';
import Loader from '../components/Loader';
import PublicShell from '../components/PublicShell';
import { useAuth } from '../context/AuthContext';
import { useAuthOptions } from '../hooks/useAuthOptions';
import { useMeta } from '../hooks/useMeta';

const GOOGLE_ERRORS = {
  cancelled: 'You cancelled the Google sign-in.',
  expired: 'The Google sign-in took too long or was opened twice. Try again.',
  unavailable: 'The Google sign-in did not work. Try again in a minute.',
  unverified: 'Google has not confirmed the email address of this Google account.',
  blocked: 'This account is disabled.',
  password: 'An account with this email already exists. Log in with your password, then connect Google in Settings.',
  'in-use': 'The account with this email uses a different Google account.'
};

export default function AuthForm({ mode }) {
  const register = mode === 'register';
  const { user, loading, login, register: signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const startedAt = useRef(Date.now());
  const [params] = useSearchParams();
  const options = useAuthOptions();
  const refused = GOOGLE_ERRORS[params.get('google')] || '';
  const [values, setValues] = useState({ username: '', email: '', identifier: '', password: '', website: '' });
  const [error, setError] = useState(refused);
  const [busy, setBusy] = useState(false);
  const [human, setHuman] = useState({ token: '', round: 0 });
  const destination = location.state?.from || '/dashboard';

  // In the app this page can already be open when Google sends the answer.
  useEffect(() => {
    if (refused) setError(refused);
  }, [refused]);

  useMeta(register ? 'Create your account' : 'Log in', register ? 'Create a CodeSphere account to practice coding problems.' : 'Log in to CodeSphere.');

  if (loading) return <Loader />;
  if (user) return <Navigate to={destination} replace />;
  if (!options) return <Loader />;
  const humanCheck = register && options.turnstile;
  const google = options.google && (!APP || googleSignIn);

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
        await signUp({ username: values.username.trim(), email: values.email.trim(), password: values.password, website: values.website, startedAt: startedAt.current, humanCheck: human.token });
      } else {
        await login({ identifier: values.identifier.trim(), password: values.password, website: values.website, startedAt: startedAt.current });
      }
      navigate(destination, { replace: true });
    } catch (e) {
      setError(e.message);
      // A check only counts once, so the next try needs a new one.
      setHuman((h) => ({ token: '', round: h.round + 1 }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicShell>
      <form className="glass authcard" onSubmit={submit}>
        <h1>{register ? 'Create your account' : 'Log in'}</h1>
        <p className="note">{register ? 'Start practicing DSA, languages and problem solving.' : 'Welcome back to CodeSphere.'}</p>
        {google && (
          <>
            <GoogleButton next={destination}>Continue with Google</GoogleButton>
            <p className="or">or use your email</p>
          </>
        )}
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
        {humanCheck && <HumanCheck key={human.round} siteKey={options.turnstile} onToken={(token) => setHuman((h) => ({ ...h, token }))} />}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button className="btn2 primary block" type="submit" disabled={busy || (humanCheck && !human.token)}>
          {busy ? 'Please wait...' : register ? 'Create account' : 'Log in'}
        </button>
        {(register || google) && (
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
