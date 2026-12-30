import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';

export default function DeleteAccount() {
  const { user, logout } = useAuth();
  const { ask, toast } = useUI();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [proof, setProof] = useState('');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!(await ask({ title: 'Delete your account for good?', text: 'Nobody can bring it back.', action: 'Delete my account', danger: true }))) return;
    try {
      await api.deleteAccount(user.hasPassword ? { password: proof } : { username: proof });
      toast('Your account is deleted');
      navigate('/', { replace: true });
      logout();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <form className="glass panel" onSubmit={submit}>
      <h2>Delete account</h2>
      <p className="note">Your profile, submissions, notes, mock tests, discussions and comments are deleted, with the replies to them.</p>
      {open ? (
        <div className="narrow">
          <label className="fl2">
            {user.hasPassword ? 'Your password' : `Type your username, ${user.username}`}
            <input className="field" type={user.hasPassword ? 'password' : 'text'} value={proof} onChange={(e) => setProof(e.target.value)} autoComplete={user.hasPassword ? 'current-password' : 'off'} autoCapitalize="none" required maxLength={72} />
          </label>
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="btn2" type="button" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn2 danger" type="submit">
              Delete my account
            </button>
          </div>
        </div>
      ) : (
        <div>
          <button className="btn2 danger" type="button" onClick={() => setOpen(true)}>
            Delete account
          </button>
        </div>
      )}
    </form>
  );
}
