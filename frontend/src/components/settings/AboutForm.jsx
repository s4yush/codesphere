import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { COUNTRIES } from '../../utils/countries';
import Flag from '../Flag';

const FIELDS = ['fullName', 'country', 'work', 'bio', 'location', 'website', 'github', 'linkedin'];

export default function AboutForm() {
  const { user, update } = useAuth();
  const { toast } = useUI();
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((key) => [key, user[key]])));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setValues((v) => ({ ...v, [key]: event.target.value }));

  const save = async (body, done) => {
    setError('');
    setBusy(true);
    try {
      const saved = await api.updateProfile(body);
      update(saved);
      // The server tidies some fields. A change of the switch above must not undo what is being typed.
      if (body === values) setValues(Object.fromEntries(FIELDS.map((key) => [key, saved[key]])));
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
        <div className="grid2">
          <label className="fl2">
            Full name
            <input className="field" maxLength={60} value={values.fullName} onChange={set('fullName')} autoComplete="name" />
          </label>
          <label className="fl2">
            Country
            <span className="pick">
              <Flag code={values.country} plain />
              <select className="field select" value={values.country} onChange={set('country')} autoComplete="country">
                <option value="">Not given</option>
                {COUNTRIES.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </span>
            <span className="hint">Your flag is shown next to your username.</span>
          </label>
          <label className="fl2">
            Company or school
            <input className="field" maxLength={80} value={values.work} onChange={set('work')} autoComplete="organization" />
          </label>
          <label className="fl2">
            City
            <input className="field" maxLength={60} value={values.location} onChange={set('location')} />
          </label>
        </div>
        <label className="fl2">
          About you
          <textarea className="field" rows={2} maxLength={200} value={values.bio} onChange={set('bio')} />
        </label>
        <div className="grid2">
          <label className="fl2">
            GitHub username
            <input className="field" maxLength={39} value={values.github} onChange={set('github')} autoComplete="off" spellCheck={false} />
          </label>
          <label className="fl2">
            LinkedIn
            <input className="field" maxLength={200} value={values.linkedin} onChange={set('linkedin')} autoComplete="off" spellCheck={false} placeholder="linkedin.com/in/your-name" />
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
