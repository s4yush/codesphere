import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';

export default function AboutForm() {
  const { user, update } = useAuth();
  const { toast } = useUI();
  const [values, setValues] = useState({ bio: user.bio, location: user.location, website: user.website, github: user.github });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setValues((v) => ({ ...v, [key]: event.target.value }));

  const save = async (body, done) => {
    setError('');
    setBusy(true);
    try {
      update(await api.updateProfile(body));
      toast(done);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass panel">
      <h2>Public profile</h2>
      <label className="chk">
        <input type="checkbox" checked={user.profilePublic} disabled={busy} onChange={(e) => save({ public: e.target.checked }, e.target.checked ? 'Your profile is public' : 'Your profile is private')} />
        <span>
          Show my profile to everyone. It lists your solved problems, activity and badges, never your email.
          {user.profilePublic && (
            <span className="note small">
              {' '}
              <Link to={`/u/${user.username}`}>Open my profile</Link>
            </span>
          )}
        </span>
      </label>
      <form
        className="narrow wider"
        onSubmit={(event) => {
          event.preventDefault();
          save(values, 'Profile saved');
        }}
      >
        <label className="fl2">
          About you
          <textarea className="field" rows={2} maxLength={200} value={values.bio} onChange={set('bio')} />
        </label>
        <div className="grid2">
          <label className="fl2">
            Location
            <input className="field" maxLength={60} value={values.location} onChange={set('location')} />
          </label>
          <label className="fl2">
            GitHub username
            <input className="field" maxLength={39} value={values.github} onChange={set('github')} autoComplete="off" spellCheck={false} />
          </label>
        </div>
        <label className="fl2">
          Website
          <input className="field" type="url" maxLength={200} value={values.website} onChange={set('website')} placeholder="https://" />
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <div>
          <button className="btn2 primary" type="submit" disabled={busy}>
            {busy ? 'Saving' : 'Save profile'}
          </button>
        </div>
      </form>
    </section>
  );
}
