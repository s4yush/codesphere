import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import CodeBlock from '../components/CodeBlock';
import ErrorNote from '../components/ErrorNote';
import Skeleton from '../components/Skeleton';
import { useUI } from '../context/UIContext';
import { useLoad } from '../hooks/useLoad';
import { useMeta } from '../hooks/useMeta';
import { VERDICTS, capitalize, languageName, timeAgo, usage } from '../utils/format';

export default function Submissions() {
  useMeta('Submissions');
  const { toast } = useUI();
  const { data: rows, error, retry } = useLoad(() => api.submissions({ limit: 200 }), []);
  const [verdict, setVerdict] = useState('');
  const [language, setLanguage] = useState('');
  const [open, setOpen] = useState(null);

  const toggle = async (row) => {
    if (open?.id === row.id) {
      setOpen(null);
      return;
    }
    try {
      setOpen(await api.submission(row.id));
    } catch (e) {
      toast(e.message, 'bad');
    }
  };

  const options = (key) => [...new Set((rows || []).map((s) => s[key]))].sort();
  const shown = (rows || []).filter((s) => (!verdict || s.verdict === verdict) && (!language || s.language === language));

  return (
    <section className="glass panel">
      <div className="th">
        <h1>Submissions</h1>
        {rows?.length > 0 && (
          <div className="chips">
            <select className="field select" value={verdict} onChange={(e) => setVerdict(e.target.value)} aria-label="Result">
              <option value="">Any result</option>
              {options('verdict').map((key) => (
                <option key={key} value={key}>
                  {VERDICTS[key] || key}
                </option>
              ))}
            </select>
            <select className="field select" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
              <option value="">Any language</option>
              {options('language').map((key) => (
                <option key={key} value={key}>
                  {languageName(key)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <ErrorNote message={error} onRetry={retry} />
      {!rows && !error && <Skeleton rows={6} tall label="Loading submissions" />}
      {rows?.length === 0 && (
        <div className="actions">
          <p className="empty">You have not submitted anything yet.</p>
          <Link className="btn2 slim" to="/problems">
            Browse problems
          </Link>
        </div>
      )}
      {rows?.length > 0 && shown.length === 0 && <p className="empty">No submission matches this choice.</p>}
      {shown.length > 0 && (
        <div className="tablewrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Problem</th>
                <th className="opt mid">Difficulty</th>
                <th className="opt">Language</th>
                <th>Result</th>
                <th className="opt mid num">Tests</th>
                <th className="opt mid num">Runtime</th>
                <th className="opt">When</th>
                <th>
                  <span className="sr">Code</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <Fragment key={s.id}>
                  <tr>
                    <td className="tt">
                      <Link to={`/problems/${s.problemSlug}`}>{s.problemTitle}</Link>
                    </td>
                    <td className="opt mid">
                      <span className={`tag t-${s.difficulty[0]}`}>{capitalize(s.difficulty)}</span>
                    </td>
                    <td className="opt">{languageName(s.language)}</td>
                    <td>
                      <span className={`vd ${s.verdict === 'accepted' ? 'ok' : 'bad'}`}>{VERDICTS[s.verdict] || s.verdict}</span>
                    </td>
                    <td className="opt mid num">
                      {s.passed}/{s.total}
                    </td>
                    <td className="opt mid num">{usage(s)}</td>
                    <td className="opt">{timeAgo(s.createdAt)}</td>
                    <td className="ac">
                      <button type="button" className="btn2 slim" aria-expanded={open?.id === s.id} onClick={() => toggle(s)}>
                        {open?.id === s.id ? 'Hide code' : 'View code'}
                      </button>
                    </td>
                  </tr>
                  {open?.id === s.id && (
                    <tr>
                      <td colSpan={8} className="codecell">
                        {open.error && <pre className="err codeview">{open.error}</pre>}
                        <CodeBlock code={open.code} language={open.language} />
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
