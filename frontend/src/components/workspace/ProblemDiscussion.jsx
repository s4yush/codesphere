import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import ThreadList from '../discuss/ThreadList';
import Skeleton from '../Skeleton';

export default function ProblemDiscussion({ slug }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api.threads({ problem: slug, sort: 'top' }).then(setData).catch((e) => setError(e.message));
  }, [slug]);
  useEffect(load, [load]);

  return (
    <>
      <div className="actions">
        <Link className="btn2 primary slim" to={`/discuss/new?problem=${slug}`}>
          Start a discussion
        </Link>
        {error && (
          <button className="btn2 slim" type="button" onClick={load}>
            Try again
          </button>
        )}
      </div>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <Skeleton rows={3} tall label="Loading discussions" />}
      {data && data.threads.length === 0 && <p className="empty">Nobody has discussed this problem yet. Ask a question or share your solution.</p>}
      {data && data.threads.length > 0 && <ThreadList threads={data.threads} showProblem={false} />}
      {data && data.total > data.threads.length && <p className="note">Showing the {data.threads.length} discussions with the most votes.</p>}
    </>
  );
}
