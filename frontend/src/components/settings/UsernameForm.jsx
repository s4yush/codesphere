import { useState } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function UsernameForm({ label = 'Save username', onSaved }) {
  const { user, update } = useAuth();
  const [name, setName] = useState(user.needsUsername ? '' : user.username);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    setBusy(true);
    try {
      update(await api.changeUsername(name.trim()));
      setMessage('Your username was changed.');
      onSaved?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="narrow" onSubmit={submit}>
      <label className="fl2">
        Username
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus={Boolean(onSaved)} required pattern="[A-Za-z0-9_]{3,32}" title="3 to 32 letters, numbers or underscores" maxLength={32} />
        <span className="hint">3 to 32 letters, numbers or underscores. {onSaved ? 'You can change it later in Settings.' : 'The address of your profile changes with it.'}</span>
      </label>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {message && !onSaved && (
        <p className="ok" role="status">
          {message}
        </p>
      )}
      <div>
        <button className="btn2 primary" type="submit" disabled={busy || (!onSaved && name.trim() === user.username)}>
          {busy ? 'Saving...' : label}
        </button>
      </div>
    </form>
  );
}
