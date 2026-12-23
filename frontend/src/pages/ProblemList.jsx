import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { Icon } from '../components/Icons';
import { useMeta } from '../hooks/useMeta';
import { capitalize } from '../utils/format';

const PAGE = 50;
const LEVEL = { easy: 0, medium: 1, hard: 2 };

const STATUS = {
  solved: ['Solved', (p) => p.solved],
  attempted: ['Attempted', (p) => p.attempted && !p.solved],
  todo: ['To do', (p) => !p.attempted]
};

const ORDERS = {
  easy: ['Easiest first', (a, b) => LEVEL[a.difficulty] - LEVEL[b.difficulty]],
  hard: ['Hardest first', (a, b) => LEVEL[b.difficulty] - LEVEL[a.difficulty]],
  acceptance: ['Highest acceptance', (a, b) => (b.acceptance ?? -1) - (a.acceptance ?? -1)],
  newest: ['Newest first', (a, b) => b.id - a.id]
};

function Status({ problem }) {
  if (problem.solved) {
    return (
      <span className="st done" title="Solved">
        <Icon name="check" />
      </span>
    );
  }
  return <span className={`st${problem.attempted ? ' tried' : ''}`} title={problem.attempted ? 'Attempted' : 'Not solved'} />;
}

export default function ProblemList() {
  useMeta('Problems');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [problems, setProblems] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(PAGE);
  const category = params.get('category') || '';
  const difficulty = params.get('difficulty') || '';
  const tag = params.get('tag') || '';
  const q = params.get('q') || '';
  const bookmarked = params.get('bookmarked') || '';
  const status = params.get('status') || '';
  const sort = params.get('sort') || '';

  // Fetch the code editor in the background, so the first problem opens without a wait.
  useEffect(() => {
    import('./ProblemDetail').catch(() => {});
  }, []);

  useEffect(() => {
    api.categories().then(setCategories).catch(() => setCategories([]));
    api.tags().then(setTags).catch(() => setTags([]));
  }, [attempt]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setLimit(PAGE);
    api
      .problems({ category, difficulty, q, tag, bookmarked }, controller.signal)
      .then(setProblems)
      .catch((e) => e.name !== 'AbortError' && setError(e.message));
    return () => controller.abort();
  }, [category, difficulty, q, tag, bookmarked, attempt]);

  const shown = useMemo(() => {
    let list = problems || [];
    if (STATUS[status]) list = list.filter(STATUS[status][1]);
    if (ORDERS[sort]) list = [...list].sort(ORDERS[sort][1]);
    return list;
  }, [problems, status, sort]);

  const filtered = Boolean(category || difficulty || q || tag || bookmarked || status);
  const clear = () => setParams(sort ? { sort } : {}, { replace: true });

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  // Prefers a question that is not solved yet.
  const surprise = () => {
    const open = shown.filter((p) => !p.solved);
    const from = open.length > 0 ? open : shown;
    navigate(`/problems/${from[Math.floor(Math.random() * from.length)].slug}`);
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
      <div className="th">
        <h1>Problems</h1>
        {problems && (
          <span className="note">
            {shown.filter((p) => p.solved).length} of {shown.length} solved
          </span>
        )}
        <button className="btn2" type="button" onClick={surprise} disabled={shown.length === 0}>
          <Icon name="shuffle" /> Pick one for me
        </button>
      </div>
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
          <select className="field select" value={status} onChange={(e) => update('status', e.target.value)} aria-label="Status">
            <option value="">Any status</option>
            {Object.entries(STATUS).map(([key, [name]]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
          <select className="field select" value={sort} onChange={(e) => update('sort', e.target.value)} aria-label="Order">
            <option value="">Default order</option>
            {Object.entries(ORDERS).map(([key, [name]]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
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
        <div className="chips tags" role="group" aria-label="Tags">
          {tags.map((t) => (
            <button key={t.tag} type="button" className={`sm${tag === t.tag ? ' on' : ''}`} aria-pressed={tag === t.tag} onClick={() => update('tag', tag === t.tag ? '' : t.tag)}>
              {t.tag}
              <small>{t.count}</small>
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
      {problems && shown.length === 0 && <p className="empty">{filtered ? 'No problems match these filters.' : 'No problems have been published yet.'}</p>}
      {shown.length > 0 && (
        <ul className="plist">
          {shown.slice(0, limit).map((p) => (
            <li key={p.id}>
              <Status problem={p} />
              <Link to={`/problems/${p.slug}`}>{p.title}</Link>
              <span className="cat">{p.category}</span>
              <span className="cat rate" title="Accepted submissions">
                {p.acceptance === null ? '' : `${p.acceptance}%`}
              </span>
              <span className={`tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
              <button type="button" className={`star${p.bookmarked ? ' on' : ''}`} aria-pressed={p.bookmarked} aria-label={p.bookmarked ? `Remove ${p.title} from saved` : `Save ${p.title}`} onClick={() => toggleBookmark(p)}>
                <Icon name="star" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {shown.length > limit && (
        <div>
          <button className="btn2" type="button" onClick={() => setLimit((n) => n + PAGE)}>
            Show {Math.min(PAGE, shown.length - limit)} more
          </button>
        </div>
      )}
    </section>
  );
}
