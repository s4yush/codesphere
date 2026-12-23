import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import ThreadList from '../components/discuss/ThreadList';
import { TOPICS } from '../components/discuss/topics';
import { Icon } from '../components/Icons';
import Skeleton from '../components/Skeleton';
import { useMeta } from '../hooks/useMeta';

export default function Discuss() {
  useMeta('Discuss');
  const [params, setParams] = useSearchParams();
  const topic = params.get('topic') || '';
  const search = params.get('search') || '';
  const sort = params.get('sort') || '';
  const mine = params.get('mine') || '';
  const page = Number(params.get('page')) || 1;
  const [term, setTerm] = useState(search);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => setTerm(search), [search]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api
      .threads({ topic, q: search, sort, mine, page }, controller.signal)
      .then(setData)
      .catch((e) => e.name !== 'AbortError' && setError(e.message));
    return () => controller.abort();
  }, [topic, search, sort, mine, page, attempt]);

  // Every change except turning the page starts again at the first page.
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (key !== 'page') next.delete('page');
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: key !== 'page' });
  };

  const filtered = Boolean(topic || search || mine);

  return (
    <section className="glass panel">
      <div className="th">
        <h1>Discuss</h1>
        <Link className="btn2 primary" to="/discuss/new">
          <Icon name="plus" /> New discussion
        </Link>
      </div>
      <div className="filters">
        <div className="chips" role="group" aria-label="Topic">
          <button type="button" className={topic ? undefined : 'on'} onClick={() => update('topic', '')}>
            All
          </button>
          {Object.entries(TOPICS).map(([key, name]) => (
            <button key={key} type="button" className={topic === key ? 'on' : undefined} onClick={() => update('topic', key)}>
              {name}
            </button>
          ))}
        </div>
        <div className="chips">
          <select className="field select" value={sort} onChange={(e) => update('sort', e.target.value)} aria-label="Order">
            <option value="">Latest activity</option>
            <option value="new">Newest</option>
            <option value="top">Most votes</option>
          </select>
          <button type="button" className={mine ? 'on' : undefined} aria-pressed={Boolean(mine)} onClick={() => update('mine', mine ? '' : '1')}>
            My posts
          </button>
        </div>
      </div>
      <form
        className="bar2"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          update('search', term.trim());
        }}
      >
        <input className="field" type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search discussions" aria-label="Search discussions" maxLength={100} />
        <button className="btn2" type="submit">
          Search
        </button>
      </form>
      {error && (
        <div className="actions">
          <p className="err" role="alert">
            {error}
          </p>
          <button className="btn2 slim" type="button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
      {!data && !error && <Skeleton rows={5} tall label="Loading discussions" />}
      {data && data.threads.length === 0 && (
        <div>
          <p className="empty">{filtered ? 'No discussions match.' : 'Nobody has started a discussion yet. Be the first.'}</p>
          {filtered && (
            <button className="btn2 slim" type="button" onClick={() => setParams({}, { replace: true })}>
              Show all discussions
            </button>
          )}
        </div>
      )}
      {data && data.threads.length > 0 && <ThreadList threads={data.threads} />}
      {data && data.pages > 1 && (
        <div className="pager">
          <button className="btn2 slim" type="button" disabled={page <= 1} onClick={() => update('page', page - 1)}>
            Previous
          </button>
          <span className="note">
            Page {data.page} of {data.pages}
          </span>
          <button className="btn2 slim" type="button" disabled={page >= data.pages} onClick={() => update('page', page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  );
}
