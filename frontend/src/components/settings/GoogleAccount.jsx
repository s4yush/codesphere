import { APP } from '#native';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import GoogleButton from '../GoogleButton';

const RESULTS = {
  connected: ['ok', 'Google is connected. You can now log in with it.'],
  claimed: ['ok', 'Google is connected. This email address had never been confirmed, so the old password was removed for your safety. You can set a new one below.'],
  cancelled: ['err', 'You cancelled the Google sign-in.'],
  expired: ['err', 'The Google sign-in took too long or was opened twice. Try again.'],
  unavailable: ['err', 'The Google sign-in did not work. Try again in a minute.'],
  'in-use': ['err', 'This Google account is already connected to another CodeSphere account.']
};

export default function GoogleAccount() {
  const { user, update } = useAuth();
  const [params, setParams] = useSearchParams();
  const [message, setMessage] = useState(() => RESULTS[params.get('google')]);

  // The result is shown once. Left in the address, it would come back with every reload.
  useEffect(() => {
    if (params.has('google')) setParams({}, { replace: true });
  }, [params, setParams]);

  const disconnect = async () => {
    try {
      update(await api.disconnectGoogle());
      setMessage(['ok', 'Google is no longer connected.']);
    } catch (e) {
      setMessage(['err', e.message]);
    }
  };

  return (
    <section className="glass panel">
      <h2>Google</h2>
      {message && (
        <p className={message[0]} role="status">
          {message[1]}
        </p>
      )}
      <p className="note">{user.googleConnected ? 'You can log in with your Google account.' : APP ? 'Open the website to connect your Google account.' : 'Connect your Google account to log in without a password.'}</p>
      <div>
        {!user.googleConnected && !APP && <GoogleButton connect="1">Connect Google</GoogleButton>}
        {user.googleConnected && user.hasPassword && (
          <button className="btn2" type="button" onClick={disconnect}>
            Disconnect Google
          </button>
        )}
        {user.googleConnected && !user.hasPassword && <p className="note small">Set a password before you disconnect Google, or you could not log in again.</p>}
      </div>
    </section>
  );
}
