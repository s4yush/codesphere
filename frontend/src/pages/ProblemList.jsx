import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import DailyCard, { QuickLink } from '../components/DailyCard';
import ErrorNote from '../components/ErrorNote';
import GuestBar from '../components/GuestBar';
import { Icon } from '../components/Icons';
import MonthCard from '../components/MonthCard';
import Skeleton from '../components/Skeleton';
import SolvedRing from '../components/SolvedRing';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { useLoad } from '../hooks/useLoad';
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
  const name = problem.solved ? 'Solved' : problem.attempted ? 'Attempted' : 'Not solved';
  return (
    <span className={`st${problem.solved ? ' done' : problem.attempted ? ' tried' : ''}`} role="img" aria-label={name} title={name}>
      {problem.solved && <Icon name="tick" />}
    </span>
  );
}

const count = (list) => {
  const out = { easy: 0, medium: 0, hard: 0, total: list.length };
  list.forEach((p) => {
    out[p.difficulty] += 1;
  });
  return out;
};

function Aside({ problems, difficulty, onDifficulty, tag, onTag }) {
  const { user } = useAuth();
  const { data: dashboard } = useLoad(() => (user ? api.dashboard('7D') : Promise.resolve(null)), [user?.id]);
  const topics = useMemo(() => {
    const seen = {};
    problems.forEach((p) => p.tags.forEach((t) => (seen[t] = (seen[t] || 0) + 1)));
    return Object.entries(seen).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [problems]);

  return (
    <aside className="stack">
      <section className="glass">
        <div className="ch">
          <h2>Progress</h2>
        </div>
        <SolvedRing solved={count(problems.filter((p) => p.solved))} available={count(problems)} active={difficulty} onPick={(key) => onDifficulty(difficulty === key ? '' : key)} />
      </section>
      {dashboard && <MonthCard days={dashboard.calendar.days} streak={dashboard.streak} />}
      {topics.length > 0 && (
        <section className="glass">
          <div className="ch">
            <h2>Topics</h2>
          </div>
          <div className="chips tags" role="group" aria-label="Topics">
            {topics.map(([name, n]) => (
              <button key={name} type="button" className={`sm${tag === name ? ' on' : ''}`} aria-pressed={tag === name} onClick={() => onTag(tag === name ? '' : name)}>
                {name}
                <small>{n}</small>
              </button>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}

export default function ProblemList() {
  useMeta('Problems', 'Coding problems by topic and difficulty. Solve them in Python, JavaScript, C, C++, Java, Go or Rust.');
  const { user } = useAuth();
  const { toast } = useUI();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [limit, setLimit] = useState(PAGE);
  const { data: problems, error, retry, setData } = useLoad((signal) => api.problems({}, signal), [user?.id]);
  const get = (key) => params.get(key) || '';
  const [category, difficulty, tag, q, bookmarked, status, sort] = ['category', 'difficulty', 'tag', 'q', 'bookmarked', 'status', 'sort'].map(get);

  // Fetch the code editor in the background, so the first problem opens without a wait.
  useEffect(() => {
    import('./ProblemDetail').catch(() => {});
  }, []);

  const areas = useMemo(() => {
    const seen = new Map();
    (problems || []).forEach((p) => seen.set(p.categorySlug, [p.category, (seen.get(p.categorySlug)?.[1] || 0) + 1]));
    return [...seen];
  }, [problems]);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = (problems || []).filter((p) => {
      const text = `${p.id} ${p.title} ${p.tags.join(' ')} ${p.tags.join(' ').replaceAll('-', ' ')}`.toLowerCase();
      return (
        (!category || p.categorySlug === category) &&
        (!difficulty || p.difficulty === difficulty) &&
        (!tag || p.tags.includes(tag)) &&
        (!bookmarked || p.bookmarked) &&
        (!STATUS[status] || STATUS[status][1](p)) &&
        words.every((word) => text.includes(word))
      );
    });
    return ORDERS[sort] ? list.sort(ORDERS[sort][1]) : list;
  }, [problems, category, difficulty, tag, q, bookmarked, status, sort]);

  const filtered = Boolean(category || difficulty || q || tag || bookmarked || status);
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setLimit(PAGE);
    setParams(next, { replace: true });
  };

  // Prefers a problem that is not solved yet.
  const surprise = () => {
    const open = shown.filter((p) => !p.solved);
    const from = open.length > 0 ? open : shown;
    navigate(`/problems/${from[Math.floor(Math.random() * from.length)].slug}`);
  };

  const mark = (slug, on) => setData((list) => list.map((p) => (p.slug === slug ? { ...p, bookmarked: on } : p)));
  const toggleBookmark = async (problem) => {
    const next = !problem.bookmarked;
    mark(problem.slug, next);
    try {
      await api.bookmark(problem.slug, next);
      toast(next ? 'Saved' : 'Removed from saved');
    } catch (e) {
      mark(problem.slug, !next);
      toast(e.message, 'bad');
    }
  };

  return (
    <div className="stack">
      {!user && <GuestBar text="You can read every problem. Create a free account to run code and keep your progress." />}
      <div className="cols3 listtop">
        <DailyCard problems={problems} />
        <QuickLink icon="roadmap" title="Follow the roadmap" text="Topics in the right order" to="/roadmap" />
        <QuickLink icon="clock" title="Take a mock test" text="Exam conditions" to="/mock" />
      </div>
      <div className="listpage">
        <section className="glass plain">
          <div className="listhead">
            <div className="th">
              <h1>Problems</h1>
              <button className="btn2 slim" type="button" onClick={surprise} disabled={shown.length === 0}>
                <Icon name="shuffle" /> Pick one for me
              </button>
            </div>
            <div className="chips" role="group" aria-label="Area">
              <button type="button" className={category === '' ? 'on' : undefined} aria-pressed={category === ''} onClick={() => update('category', '')}>
                All
              </button>
              {areas.map(([slug, [name, n]]) => (
                <button key={slug} type="button" className={category === slug ? 'on' : undefined} aria-pressed={category === slug} onClick={() => update('category', slug)}>
                  {name}
                  <small>{n}</small>
                </button>
              ))}
            </div>
            <div className="chips tools">
              <input className="field" type="search" value={q} onChange={(e) => update('q', e.target.value)} placeholder="Search title, number or topic" aria-label="Search problems" maxLength={80} />
              <select className="field select" value={difficulty} onChange={(e) => update('difficulty', e.target.value)} aria-label="Difficulty">
                <option value="">Difficulty</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              {user && (
                <select className="field select" value={status} onChange={(e) => update('status', e.target.value)} aria-label="Status">
                  <option value="">Status</option>
                  {Object.entries(STATUS).map(([key, [name]]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
              <select className="field select" value={sort} onChange={(e) => update('sort', e.target.value)} aria-label="Order">
                <option value="">Order</option>
                {Object.entries(ORDERS).map(([key, [name]]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
              {user && (
                <button type="button" className={bookmarked ? 'on' : undefined} aria-pressed={Boolean(bookmarked)} onClick={() => update('bookmarked', bookmarked ? '' : '1')}>
                  <Icon name="star" /> Saved
                </button>
              )}
              {filtered && (
                <button type="button" onClick={() => setParams(sort ? { sort } : {}, { replace: true })}>
                  <Icon name="close" /> Clear
                </button>
              )}
            </div>
            <ErrorNote message={error} onRetry={retry} />
          </div>
          {!problems && !error && <Skeleton rows={7} tall label="Loading problems" />}
          {problems && shown.length === 0 && <p className="empty pad">{filtered ? 'No problem matches these filters.' : 'No problems have been published yet.'}</p>}
          {shown.length > 0 && (
            <>
              <div className="prow head" aria-hidden="true">
                <span />
                <span>Title</span>
                <span className="rate">Acceptance</span>
                <span className="lev">Difficulty</span>
                <span />
              </div>
              <ul>
                {shown.slice(0, limit).map((p) => (
                  <li key={p.id} className="prow">
                    <Status problem={p} />
                    <Link to={`/problems/${p.slug}`}>
                      <span className="no">{p.id}.</span> {p.title}
                      <small>{[p.category, ...p.tags.slice(0, 3)].join(' · ')}</small>
                    </Link>
                    <span className="rate num">{p.acceptance === null ? '–' : `${p.acceptance}%`}</span>
                    <span className={`lev tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
                    {user ? (
                      <button type="button" className={`star${p.bookmarked ? ' on' : ''}`} aria-pressed={p.bookmarked} aria-label={p.bookmarked ? `Remove ${p.title} from saved` : `Save ${p.title}`} onClick={() => toggleBookmark(p)}>
                        <Icon name="star" />
                      </button>
                    ) : (
                      <span />
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {shown.length > limit && (
            <button className="btn2 more" type="button" onClick={() => setLimit((n) => n + PAGE)}>
              Show {Math.min(PAGE, shown.length - limit)} more
            </button>
          )}
        </section>
        {problems && <Aside problems={problems} difficulty={difficulty} onDifficulty={(v) => update('difficulty', v)} tag={tag} onTag={(v) => update('tag', v)} />}
      </div>
    </div>
  );
}
