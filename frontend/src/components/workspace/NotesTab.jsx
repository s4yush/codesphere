import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import ErrorNote from '../ErrorNote';
import Skeleton from '../Skeleton';

const SAYS = { saved: 'Saved', saving: 'Saving', open: 'Not saved yet' };

// Private notes. They save themselves a moment after the last key, and when the tab closes.
export default function NotesTab({ slug }) {
  const [body, setBody] = useState(null);
  const [state, setState] = useState('saved');
  const [error, setError] = useState('');
  const pending = useRef(null);
  const timer = useRef(0);

  const load = useCallback(() => {
    setError('');
    api.note(slug).then((note) => setBody(note.body)).catch((e) => setError(e.message));
  }, [slug]);
  useEffect(load, [load]);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const text = pending.current;
    if (text === null) return;
    pending.current = null;
    setState('saving');
    try {
      await api.saveNote(slug, text);
      setError('');
      setState(pending.current === null ? 'saved' : 'open');
    } catch (e) {
      pending.current ??= text;
      setError(e.message);
      setState('open');
    }
  }, [slug]);
  useEffect(() => () => void save(), [save]);

  const change = (event) => {
    setBody(event.target.value);
    pending.current = event.target.value;
    setState('open');
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 900);
  };

  if (body === null) return error ? <ErrorNote message={error} onRetry={load} /> : <Skeleton rows={4} label="Loading your notes" />;
  return (
    <div className="notes">
      <div className="th">
        <p className="note small">Only you can see this.</p>
        <span className="note small" role="status">
          {SAYS[state]}
        </span>
      </div>
      <textarea className="field mono" value={body} onChange={change} onBlur={save} maxLength={10000} placeholder="Ideas, mistakes to avoid, complexity" aria-label="Your notes for this problem" />
      <ErrorNote message={error} onRetry={save} />
    </div>
  );
}
