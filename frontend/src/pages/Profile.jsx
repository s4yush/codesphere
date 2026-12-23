import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import GoogleAccount from '../components/settings/GoogleAccount';
import PasswordForm from '../components/settings/PasswordForm';
import UsernameForm from '../components/settings/UsernameForm';
import { useAuth } from '../context/AuthContext';
import { useAuthOptions } from '../hooks/useAuthOptions';
import { useMeta } from '../hooks/useMeta';
import { monthYear } from '../utils/format';

export default function Profile() {
  useMeta('Settings');
  const { user, logout, refresh, update } = useAuth();
  const options = useAuthOptions();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Runs an action and shows its result under the account details.
  const act = async (action, done) => {
    setError('');
    setMessage('');
    try {
      await action();
      setMessage(done);
    } catch (e) {
      setError(e.message);
    }
  };

  const resend = () => act(api.resendVerification, 'Verification email sent. Check your inbox.');
  const togglePublic = (event) => {
    const isPublic = event.target.checked;
    act(async () => {
      await api.updateProfile(isPublic);
      await refresh();
    }, isPublic ? 'Your profile is public.' : 'Your profile is private.');
  };
  const endOthers = () => act(async () => update(await api.endOtherSessions()), 'Every other device has been logged out.');

  return (
    <div className="stack">
      <section className="glass panel">
        <h1>Settings</h1>
        <dl className="facts">
          <div>
            <dt>Username</dt>
            <dd>{user.username}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              {user.email} <span className={`vd ${user.emailVerified ? 'ok' : 'bad'}`}>{user.emailVerified ? 'Verified' : 'Not verified'}</span>
            </dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{user.role === 'admin' ? 'Administrator' : 'Member'}</dd>
          </div>
          <div>
            <dt>Joined</dt>
            <dd>{monthYear(user.createdAt)}</dd>
          </div>
        </dl>
        <label className="chk">
          <input type="checkbox" checked={user.profilePublic} onChange={togglePublic} />
          Public profile. Anyone with the link can see your solved count, badges and recent solves.
        </label>
        {user.profilePublic && (
          <p className="note">
            Your profile: <Link to={`/u/${user.username}`}>/u/{user.username}</Link>
          </p>
        )}
        {message && (
          <p className="ok" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          {!user.emailVerified && options?.email && (
            <button className="btn2" type="button" onClick={resend}>
              Send verification email
            </button>
          )}
          <button className="btn2" type="button" onClick={endOthers}>
            Log out other devices
          </button>
          <button className="btn2" type="button" onClick={() => logout()}>
            Log out
          </button>
        </div>
      </section>
      {options?.google && <GoogleAccount />}
      <section className="glass panel">
        <h2>Change username</h2>
        <UsernameForm />
      </section>
      <PasswordForm />
    </div>
  );
}
