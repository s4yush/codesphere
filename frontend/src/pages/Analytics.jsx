import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useMeta } from '../hooks/useMeta';
import { VERDICTS, capitalize, timeAgo } from '../utils/format';

export default function Analytics() {
  useMeta('Submissions');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    setError('');
    api.submissions({ limit: 100 }).then(setRows).catch((e) => setError(e.message));
  }, [attempt]);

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
    <section className="glass panel">
      <h1>Submissions</h1>
      {error && (
        <div className="actions">
          <p className="err" role="alert">
            {error}
          </p>
          {!rows && (
            <button className="btn2 slim" type="button" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          )}
        </div>
      )}
      {!rows && !error && <p className="empty">Loading...</p>}
      {rows && rows.length === 0 && <p className="empty">You have not submitted anything yet.</p>}
      {rows && rows.length > 0 && (
        <div className="tablewrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Problem</th>
                <th className="opt mid">Difficulty</th>
                <th className="opt">Language</th>
                <th>Result</th>
                <th className="opt mid">Tests</th>
                <th className="opt mid">Runtime</th>
                <th className="opt">When</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <Fragment key={s.id}>
                  <tr>
                    <td className="tt">
                      <Link to={`/problems/${s.problemSlug}`}>{s.problemTitle}</Link>
                    </td>
                    <td className="opt mid">
                      <span className={`tag t-${s.difficulty[0]}`}>{capitalize(s.difficulty)}</span>
                    </td>
                    <td className="opt">{s.language}</td>
                    <td>
                      <span className={`vd ${s.verdict === 'accepted' ? 'ok' : 'bad'}`}>{VERDICTS[s.verdict] || s.verdict}</span>
                    </td>
                    <td className="opt mid">
                      {s.passed} / {s.total}
                    </td>
                    <td className="opt mid">{s.runtimeMs} ms</td>
                    <td className="opt">{timeAgo(s.createdAt)}</td>
                    <td className="ac">
                      <button type="button" className="btn2 slim" onClick={() => toggle(s)}>
                        {open?.id === s.id ? 'Hide code' : 'View code'}
                      </button>
                    </td>
                  </tr>
                  {open?.id === s.id && (
                    <tr>
                      <td colSpan={8} className="codecell">
                        {open.error && <p className="err">{open.error}</p>}
                        <pre className="codeview">{open.code}</pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
