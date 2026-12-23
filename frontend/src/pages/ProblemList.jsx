import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { Icon } from '../components/Icons';
import { useMeta } from '../hooks/useMeta';
import { capitalize } from '../utils/format';

export default function ProblemList() {
  useMeta('Problems');
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [problems, setProblems] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const category = params.get('category') || '';
  const difficulty = params.get('difficulty') || '';
  const tag = params.get('tag') || '';
  const q = params.get('q') || '';
  const bookmarked = params.get('bookmarked') || '';

  useEffect(() => {
    api.categories().then(setCategories).catch(() => setCategories([]));
    api.tags().then(setTags).catch(() => setTags([]));
  }, [attempt]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api
      .problems({ category, difficulty, q, tag, bookmarked }, controller.signal)
      .then(setProblems)
      .catch((e) => e.name !== 'AbortError' && setError(e.message));
    return () => controller.abort();
  }, [category, difficulty, q, tag, bookmarked, attempt]);

  const filtered = Boolean(category || difficulty || q || tag || bookmarked);
  const clear = () => setParams({}, { replace: true });

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const toggleBookmark = async (problem) => {
    const next = !problem.bookmarked;
    setProblems((list) => list.map((p) => (p.slug === problem.slug ? { ...p, bookmarked: next } : p)));
    try {
      await api.bookmark(problem.slug, next);
    } catch (e) {
      setProblems((list) => list.map((p) => (p.slug === problem.slug ? { ...p, bookmarked: !next } : p)));
      setError(e.message);
    }
  };

  return (
    <section className="glass panel">
      <h1>Problems</h1>
      <div className="filters">
        <div className="chips" role="group" aria-label="Area">
          <button type="button" className={category === '' ? 'on' : undefined} onClick={() => update('category', '')}>
            All
          </button>
          {categories.map((c) => (
            <button key={c.id} type="button" className={category === c.slug ? 'on' : undefined} onClick={() => update('category', c.slug)}>
              {c.name}
              <small>{c.count}</small>
            </button>
          ))}
        </div>
        <div className="chips">
          <select className="field select" value={difficulty} onChange={(e) => update('difficulty', e.target.value)} aria-label="Difficulty">
            <option value="">All difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <button type="button" className={bookmarked ? 'on' : undefined} aria-pressed={Boolean(bookmarked)} onClick={() => update('bookmarked', bookmarked ? '' : '1')}>
            Saved
          </button>
          {filtered && (
            <button type="button" onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
      </div>
      {tags.length > 0 && (
        <div className="chips" role="group" aria-label="Tags">
          {tags.map((t) => (
            <button key={t.tag} type="button" className={`sm${tag === t.tag ? ' on' : ''}`} onClick={() => update('tag', tag === t.tag ? '' : t.tag)}>
              {t.tag}
            </button>
          ))}
        </div>
      )}
      {q && (
        <p className="note">
          Results for &ldquo;{q}&rdquo;
        </p>
      )}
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
      {!problems && !error && <p className="empty">Loading problems...</p>}
      {problems && problems.length === 0 && <p className="empty">{filtered ? 'No problems match these filters.' : 'No problems have been published yet.'}</p>}
      {problems && problems.length > 0 && (
        <ul className="plist">
          {problems.map((p) => (
            <li key={p.id}>
              <span className={`st${p.solved ? ' done' : ''}`} title={p.solved ? 'Solved' : 'Not solved'}>
                {p.solved && <Icon name="check" />}
              </span>
              <Link to={`/problems/${p.slug}`}>{p.title}</Link>
              <span className="cat">{p.category}</span>
              <span className={`tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
              <button type="button" className={`star${p.bookmarked ? ' on' : ''}`} aria-pressed={p.bookmarked} aria-label={p.bookmarked ? `Remove ${p.title} from saved` : `Save ${p.title}`} onClick={() => toggleBookmark(p)}>
                <Icon name="star" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
