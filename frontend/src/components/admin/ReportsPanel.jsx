import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { timeAgo } from '../../utils/format';
import Skeleton from '../Skeleton';

const REASONS = { spam: 'Spam', abuse: 'Insults or hate', sexual: 'Sexual content', illegal: 'Illegal or private', other: 'Something else' };

export default function ReportsPanel() {
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api.admin.reports().then(setReports).catch((e) => setError(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);

  const close = async (id) => {
    setError('');
    try {
      await api.admin.closeReport(id);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <section className="glass panel">
      <h2>Reports</h2>
      <p className="note">Open what was reported and delete it there if it breaks the rules. You can block a person under Users.</p>
      {error && <p className="err">{error}</p>}
      {!reports && !error && <Skeleton rows={4} tall />}
      {reports?.length === 0 && <p className="empty">Nothing is reported.</p>}
      {reports?.map((r) => (
        <article key={r.id} className="comment">
          <p className="by">
            <span className="tagchip pin">{REASONS[r.reason]}</span>
            <span>
              {r.threadId ? (r.commentId ? 'Comment' : 'Discussion') : 'Profile'} by {r.person}
            </span>
            <time dateTime={r.createdAt}>{timeAgo(r.createdAt)}</time>
          </p>
          {r.text && <p className="reported">{r.text}</p>}
          <p className="note small">
            {r.reporter}
            {r.note ? `: ${r.note}` : ' gave no details'}
          </p>
          <div className="actions">
            <Link className="btn2 slim" to={r.threadId ? `/discuss/${r.threadId}` : `/u/${r.person}`}>
              Open
            </Link>
            <button type="button" className="btn2 slim" onClick={() => close(r.id)}>
              Done
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
