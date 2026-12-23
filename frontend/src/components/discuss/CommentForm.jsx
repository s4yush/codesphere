import { useState } from 'react';
import PostEditor from './PostEditor';

export default function CommentForm({ initial = '', label, save, onCancel }) {
  const [body, setBody] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await save(body);
      setBody('');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="panelbody" onSubmit={submit}>
      <PostEditor label="Comment" rows={4} maxLength={8000} value={body} onChange={setBody} placeholder="Write a comment" autoFocus={Boolean(onCancel)} />
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="btn2 primary" type="submit" disabled={busy || !body.trim()}>
          {busy ? 'Saving...' : label}
        </button>
        {onCancel && (
          <button className="btn2" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
