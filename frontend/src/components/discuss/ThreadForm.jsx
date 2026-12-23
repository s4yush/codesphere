import { useState } from 'react';
import PostEditor from './PostEditor';
import { TOPICS } from './topics';

// save(values) returns a promise. The form shows its error and stays open when it fails.
export default function ThreadForm({ initial, label, save, onCancel }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await save(form);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <form className="panelbody" onSubmit={submit}>
      <label className="fl2">
        Title
        <input className="field" value={form.title} onChange={(e) => set('title')(e.target.value)} required minLength={5} maxLength={150} />
      </label>
      <div className="fl2" role="group" aria-label="Topic">
        Topic
        <div className="chips">
          {Object.entries(TOPICS).map(([key, name]) => (
            <button key={key} type="button" className={`sm${form.topic === key ? ' on' : ''}`} aria-pressed={form.topic === key} onClick={() => set('topic')(key)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <PostEditor label="Text" rows={10} maxLength={20000} value={form.body} onChange={set('body')} placeholder="Describe your question or idea." />
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="btn2 primary" type="submit" disabled={busy || !form.body.trim()}>
          {busy ? 'Saving...' : label}
        </button>
        <button className="btn2" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
