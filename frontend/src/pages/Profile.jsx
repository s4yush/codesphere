import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../hooks/useMeta';
import { monthYear } from '../utils/format';

export default function Profile() {
  useMeta('Settings');
  const { user, logout, refresh } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const resend = async () => {
    setError('');
    setMessage('');
    try {
      await api.resendVerification();
      setMessage('Verification email sent. Check your inbox.');
    } catch (e) {
      setError(e.message);
    }
  };

  const togglePublic = async (event) => {
    setError('');
    try {
      await api.updateProfile(event.target.checked);
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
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
      {!user.emailVerified && (
        <div>
          <button className="btn2" type="button" onClick={resend}>
            Send verification email
          </button>
        </div>
      )}
      <label className="chk">
        <input type="checkbox" checked={user.profilePublic} onChange={togglePublic} />
        Public profile. Anyone with the link can see your solved count, badges and recent solves.
      </label>
      {user.profilePublic && (
        <p className="note">
          Your profile: <Link to={`/u/${user.username}`}>/u/{user.username}</Link>
        </p>
      )}
      {message && <p className="ok">{message}</p>}
      {error && <p className="err">{error}</p>}
      <div>
        <button className="btn2" type="button" onClick={() => logout()}>
          Log out
        </button>
      </div>
    </section>
  );
}
