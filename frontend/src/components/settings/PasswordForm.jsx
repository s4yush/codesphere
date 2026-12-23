import { useState } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

const EMPTY = { current: '', password: '', repeat: '' };

export default function PasswordForm() {
  const { user, update } = useAuth();
  const [values, setValues] = useState(EMPTY);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setValues((v) => ({ ...v, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    if (values.password !== values.repeat) {
      setError('The two new passwords are not the same.');
      return;
    }
    setBusy(true);
    try {
      update(await api.changePassword({ current: values.current, password: values.password }));
      setValues(EMPTY);
      setMessage('Your new password is saved. Every other device has been logged out.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="glass panel" onSubmit={submit}>
      <h2>{user.hasPassword ? 'Change password' : 'Set a password'}</h2>
      {!user.hasPassword && <p className="note">You sign in with Google. With a password you can also log in by email.</p>}
      <div className="narrow">
        <input type="text" autoComplete="username" value={user.username} readOnly hidden />
        {user.hasPassword && (
          <label className="fl2">
            Current password
            <input className="field" type="password" value={values.current} onChange={set('current')} autoComplete="current-password" required maxLength={72} />
          </label>
        )}
        <label className="fl2">
          New password
          <input className="field" type="password" value={values.password} onChange={set('password')} autoComplete="new-password" required minLength={10} maxLength={72} />
          <span className="hint">At least 10 characters. Avoid common passwords.</span>
        </label>
        <label className="fl2">
          New password again
          <input className="field" type="password" value={values.repeat} onChange={set('repeat')} autoComplete="new-password" required maxLength={72} />
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="ok" role="status">
            {message}
          </p>
        )}
        <div>
          <button className="btn2 primary" type="submit" disabled={busy}>
            {busy ? 'Saving...' : user.hasPassword ? 'Change password' : 'Set password'}
          </button>
        </div>
      </div>
    </form>
  );
}
