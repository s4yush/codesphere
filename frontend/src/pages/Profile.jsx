import { APP } from '#native';
import { api } from '../api/client';
import AboutForm from '../components/settings/AboutForm';
import AppSettings from '../components/settings/AppSettings';
import BlockedPeople from '../components/settings/BlockedPeople';
import DeleteAccount from '../components/settings/DeleteAccount';
import GoogleAccount from '../components/settings/GoogleAccount';
import PasswordForm from '../components/settings/PasswordForm';
import PhotoPicker from '../components/settings/PhotoPicker';
import UsernameForm from '../components/settings/UsernameForm';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { useAuthOptions } from '../hooks/useAuthOptions';
import { useMeta } from '../hooks/useMeta';
import { monthYear } from '../utils/format';

export default function Profile() {
  useMeta('Settings');
  const { user, logout, update } = useAuth();
  const { toast } = useUI();
  const options = useAuthOptions();

  const act = async (action, done) => {
    try {
      await action();
      toast(done);
    } catch (e) {
      toast(e.message, 'bad');
    }
  };

  return (
    <div className="stack settings">
      <h1>Settings</h1>
      <section className="glass panel">
        <PhotoPicker>
          <h2>{user.username}</h2>
          <p className="note">
            {user.email} <span className={`vd ${user.emailVerified ? 'ok' : 'bad'}`}>{user.emailVerified ? 'Verified' : 'Not verified'}</span>
          </p>
          <p className="note small">
            {user.role === 'admin' ? 'Administrator' : 'Member'} since {monthYear(user.createdAt)}
          </p>
        </PhotoPicker>
        {!user.emailVerified && options?.email && (
          <div>
            <button className="btn2" type="button" onClick={() => act(api.resendVerification, 'Verification email sent')}>
              Send verification email
            </button>
          </div>
        )}
      </section>
      <section className="glass panel">
        <h2>Username</h2>
        <UsernameForm />
      </section>
      <AboutForm />
      {APP && <AppSettings />}
      {options?.google && <GoogleAccount />}
      <PasswordForm />
      <section className="glass panel">
        <h2>Devices</h2>
        <p className="note">Used a shared computer? Log out everywhere except here.</p>
        <div className="actions">
          <button className="btn2" type="button" onClick={() => act(async () => update(await api.endOtherSessions()), 'Every other device is logged out')}>
            Log out other devices
          </button>
          <button className="btn2" type="button" onClick={() => logout()}>
            Log out here
          </button>
        </div>
      </section>
      <BlockedPeople />
      <DeleteAccount />
    </div>
  );
}
