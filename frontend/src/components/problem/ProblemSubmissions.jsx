import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client';
import { VERDICTS, timeAgo } from '../../utils/format';

export default function ProblemSubmissions({ slug, onUse }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api.submissions({ problem: slug, limit: 50 }).then(setRows).catch((e) => setError(e.message));
  }, [slug]);
  useEffect(load, [load]);

  const toggle = async (row) => {
    if (open?.id === row.id) {
      setOpen(null);
      return;
    }
    setError('');
    try {
      setOpen(await api.submission(row.id));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      {error && (
        <div className="actions">
          <p className="err" role="alert">
            {error}
          </p>
          {!rows && (
            <button className="btn2 slim" type="button" onClick={load}>
              Try again
            </button>
          )}
        </div>
      )}
      {!rows && !error && <p className="empty">Loading submissions...</p>}
      {rows && rows.length === 0 && <p className="empty">You have not submitted this problem yet.</p>}
      {rows && rows.length > 0 && (
        <ul className="subs">
          {rows.map((s) => (
            <li key={s.id}>
              <button type="button" aria-expanded={open?.id === s.id} onClick={() => toggle(s)}>
                <span className={`vd ${s.verdict === 'accepted' ? 'ok' : 'bad'}`}>{VERDICTS[s.verdict] || s.verdict}</span>
                <span>{s.language}</span>
                <span>{s.runtimeMs} ms</span>
                <time dateTime={s.createdAt}>{timeAgo(s.createdAt)}</time>
              </button>
              {open?.id === s.id && (
                <div className="panelbody">
                  {open.error && <pre className="err codeview">{open.error}</pre>}
                  <pre className="codeview">{open.code}</pre>
                  <div>
                    <button className="btn2 slim" type="button" onClick={() => onUse(open.language, open.code)}>
                      Put in the editor
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
