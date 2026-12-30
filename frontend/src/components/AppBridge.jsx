import { APP, listen } from '#native';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icons';

// Connects the pages with the phone they run on: links, the back button, notifications and the connection.
export default function AppBridge() {
  const navigate = useNavigate();
  const { update } = useAuth();
  const [online, setOnline] = useState(true);

  useEffect(
    () =>
      listen({
        open: (path) => navigate(path),
        signIn: async (answer) => update(await api.appSession(answer))
      }),
    [navigate, update]
  );
  useEffect(() => {
    const onChange = (event) => setOnline(event.detail);
    window.addEventListener('cs:connection', onChange);
    return () => window.removeEventListener('cs:connection', onChange);
  }, []);

  if (!APP || online) return null;
  return (
    <p className="offline" role="status">
      <Icon name="alert" /> No connection. You see what was saved on this phone.
    </p>
  );
}
