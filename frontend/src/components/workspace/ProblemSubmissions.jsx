import { useState } from 'react';
import { api } from '../../api/client';
import { useLoad } from '../../hooks/useLoad';
import { VERDICTS, languageName, timeAgo, usage } from '../../utils/format';
import CodeBlock from '../CodeBlock';
import ErrorNote from '../ErrorNote';
import Skeleton from '../Skeleton';
import SpeedCard from './SpeedCard';

export default function ProblemSubmissions({ slug, onUse }) {
  const { data: rows, error, retry } = useLoad(() => api.submissions({ problem: slug, limit: 50 }), [slug]);
  const [open, setOpen] = useState(null);
  const [failed, setFailed] = useState('');

  const toggle = async (row) => {
    if (open?.id === row.id) {
      setOpen(null);
      return;
    }
    setFailed('');
    try {
      setOpen(await api.submission(row.id));
    } catch (e) {
      setFailed(e.message);
    }
  };

  if (!rows) return error ? <ErrorNote message={error} onRetry={retry} /> : <Skeleton rows={4} tall label="Loading submissions" />;
  return (
    <>
      <ErrorNote message={failed} />
      {rows.length === 0 && <p className="empty">You have not submitted this problem yet.</p>}
      <ul className="subs">
        {rows.map((s) => (
          <li key={s.id}>
            <button type="button" aria-expanded={open?.id === s.id} onClick={() => toggle(s)}>
              <b className={s.verdict === 'accepted' ? 'ok' : 'err'}>{VERDICTS[s.verdict] || s.verdict}</b>
              <span className="tagchip">{languageName(s.language)}</span>
              <span className="num">{usage(s)}</span>
              <time dateTime={s.createdAt}>{timeAgo(s.createdAt)}</time>
            </button>
            {open?.id === s.id && (
              <div className="panelbody">
                {open.error && <pre className="err codeview">{open.error}</pre>}
                {s.verdict === 'accepted' && <SpeedCard id={s.id} />}
                <CodeBlock code={open.code} language={open.language} />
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
    </>
  );
}
