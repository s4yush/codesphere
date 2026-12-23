import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import CodeEditor from '../components/CodeEditor';
import { Icon } from '../components/Icons';
import LanguageSelect from '../components/LanguageSelect';
import OutputPanel from '../components/OutputPanel';
import MockBar from '../components/problem/MockBar';
import ProblemDiscussion from '../components/problem/ProblemDiscussion';
import ProblemSubmissions from '../components/problem/ProblemSubmissions';
import Statement from '../components/problem/Statement';
import RichText from '../components/RichText';
import { useMeta } from '../hooks/useMeta';
import { capitalize } from '../utils/format';
import { TEMPLATES, loadCode, loadEditorPrefs, loadLanguage, saveCode, saveEditorPrefs, saveLanguage } from '../utils/templates';

// The running mock test, if this problem is one of its questions.
const runningTest = (slug) =>
  api
    .mockTests()
    .then(({ running }) => (running?.problems.some((p) => p.slug === slug) ? running : null))
    .catch(() => null);

export default function ProblemDetail() {
  const { slug } = useParams();
  // Remount per problem so late responses never land on a different one.
  return <Loaded key={slug} slug={slug} />;
}

function Loaded({ slug }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useMeta(data?.problem.title || 'Problem');

  useEffect(() => {
    let active = true;
    setError('');
    Promise.all([api.problem(slug), runningTest(slug)])
      .then(([problem, test]) => active && setData({ problem, test }))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  if (error) {
    return (
      <div className="glass panel">
        <p className="err">{error}</p>
        <div className="actions">
          <button className="btn2 primary" type="button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
          <Link className="btn2" to="/problems">
            Back to problems
          </Link>
        </div>
      </div>
    );
  }
  if (!data) return <p className="empty">Loading problem...</p>;
  return <Workspace slug={slug} first={data.problem} firstTest={data.test} />;
}

function Workspace({ slug, first, firstTest }) {
  const [problem, setProblem] = useState(first);
  const [test, setTest] = useState(firstTest);
  const [over, setOver] = useState(false);
  // A question that was solved before starts empty in a mock test, instead of showing the old solution.
  const [draft] = useState(() => (firstTest?.problems.find((p) => p.slug === slug).solvedBefore ? `mock${firstTest.id}:${slug}` : slug));
  const [languages, setLanguages] = useState([]);
  const [language, setLanguage] = useState(loadLanguage);
  const [prefs, setPrefs] = useState(loadEditorPrefs);
  const [code, setCode] = useState(() => loadCode(draft, language));
  const [side, setSide] = useState('description');
  const [tab, setTab] = useState('samples');
  const [stdin, setStdin] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [bookmarked, setBookmarked] = useState(first.bookmarked);
  const [submitted, setSubmitted] = useState(0);
  const inTest = Boolean(test) && !over;

  useEffect(() => {
    api.languages().then(setLanguages).catch(() => setLanguages([]));
  }, []);

  const changeLanguage = (next) => {
    saveLanguage(next);
    setLanguage(next);
    setCode(loadCode(draft, next));
  };

  const changePrefs = (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveEditorPrefs(next);
  };

  const changeCode = useCallback(
    (next) => {
      setCode(next);
      saveCode(draft, language, next);
    },
    [draft, language]
  );

  const mayReplace = (next) => !code.trim() || code === next || code === TEMPLATES[language] || window.confirm('Replace the code in the editor?');

  const reset = () => {
    if (mayReplace(TEMPLATES[language])) changeCode(TEMPLATES[language]);
  };

  const openSubmission = (nextLanguage, nextCode) => {
    if (!mayReplace(nextCode)) return;
    saveLanguage(nextLanguage);
    saveCode(draft, nextLanguage, nextCode);
    setLanguage(nextLanguage);
    setCode(nextCode);
  };

  const toggleBookmark = async () => {
    const next = !bookmarked;
    setBookmarked(next);
    try {
      await api.bookmark(slug, next);
    } catch {
      setBookmarked(!next);
    }
  };

  const execute = async (kind) => {
    if (busy || !code.trim()) return;
    setBusy(kind);
    setError('');
    setResult(null);
    try {
      const payload = { language, code };
      if (kind === 'run' && tab === 'custom') payload.stdin = stdin;
      const data = kind === 'run' ? await api.run(slug, payload) : await api.submit(slug, payload);
      setResult(data);
      if (kind === 'submit') {
        setSubmitted((n) => n + 1);
        if (data.report.verdict === 'accepted') {
          api.problem(slug).then(setProblem).catch(() => null);
          if (inTest) runningTest(slug).then((next) => next && setTest(next));
        }
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };

  const shortcut = (event) => {
    if (!(event.ctrlKey || event.metaKey) || (event.key !== 'Enter' && event.key !== "'")) return;
    event.preventDefault();
    event.stopPropagation();
    execute(event.key === 'Enter' ? 'submit' : 'run');
  };

  const hasEditorial = Boolean(problem.editorial) || problem.editorialLocked;
  const tabs = [
    ['description', 'Description'],
    ...(hasEditorial ? [['editorial', 'Editorial']] : []),
    ['discussion', problem.discussions ? `Discussion (${problem.discussions})` : 'Discussion'],
    ['submissions', 'Submissions']
  ];
  const shown = inTest ? 'description' : side;

  return (
    <>
      {test && <MockBar test={test} slug={slug} over={over} onEnd={() => setOver(true)} />}
      <div className="solve">
        <section className="glass panel statement">
          <div className="crumbs">
            <Link className="back" to={inTest ? '/mock' : '/problems'}>
              {inTest ? 'Mock test' : 'All problems'}
            </Link>
            {!inTest && (
              <span>
                {problem.prev && (
                  <Link className="icon-btn" to={`/problems/${problem.prev}`} aria-label="Previous problem" title="Previous problem">
                    <Icon name="prev" />
                  </Link>
                )}
                {problem.next && (
                  <Link className="icon-btn" to={`/problems/${problem.next}`} aria-label="Next problem" title="Next problem">
                    <Icon name="next" />
                  </Link>
                )}
              </span>
            )}
          </div>
          <div className="th">
            <h1>{problem.title}</h1>
            <button type="button" className={`star${bookmarked ? ' on' : ''}`} aria-pressed={bookmarked} aria-label={bookmarked ? 'Remove from saved' : 'Save problem'} onClick={toggleBookmark}>
              <Icon name="star" />
            </button>
          </div>
          <div className="meta2">
            <span className={`tag t-${problem.difficulty[0]}`}>{capitalize(problem.difficulty)}</span>
            {problem.solved && <span className="vd ok">Solved</span>}
            <span className="cat">{problem.category}</span>
            <span className="cat">{problem.timeLimitMs} ms</span>
            {problem.acceptance !== null && <span className="cat">{problem.acceptance}% accepted</span>}
            {!inTest &&
              (problem.tags || []).map((t) => (
                <Link key={t} className="tagchip" to={`/problems?tag=${encodeURIComponent(t)}`}>
                  {t}
                </Link>
              ))}
          </div>
          {!inTest && (
            <div className="subtabs" role="tablist" aria-label="Problem">
              {tabs.map(([key, name]) => (
                <button key={key} type="button" role="tab" aria-selected={shown === key} className={shown === key ? 'on' : undefined} onClick={() => setSide(key)}>
                  {name}
                </button>
              ))}
            </div>
          )}
          {/* Kept while another tab is open, so opened hints stay open. */}
          <div className="panelbody" hidden={shown !== 'description'}>
            <Statement problem={problem} hideHints={inTest} />
          </div>
          {shown === 'editorial' && (problem.editorial ? <RichText text={problem.editorial} /> : <p className="note">The editorial unlocks after you solve this problem.</p>)}
          {shown === 'discussion' && <ProblemDiscussion slug={slug} />}
          {shown === 'submissions' && <ProblemSubmissions key={submitted} slug={slug} onUse={openSubmission} />}
        </section>

        <section className="glass panel workspace" onKeyDownCapture={shortcut}>
          <div className="bar2">
            <div className="actions">
              <LanguageSelect languages={languages} value={language} onChange={changeLanguage} />
              <select className="field select" value={prefs.fontSize} onChange={(e) => changePrefs({ fontSize: Number(e.target.value) })} aria-label="Font size">
                {[12, 14, 16, 18, 20].map((n) => (
                  <option key={n} value={n}>
                    {n}px
                  </option>
                ))}
              </select>
              <select className="field select" value={prefs.theme} onChange={(e) => changePrefs({ theme: e.target.value })} aria-label="Editor theme">
                <option value="vs-dark">Dark</option>
                <option value="vs">Light</option>
                <option value="hc-black">Contrast</option>
              </select>
              <button className="btn2" type="button" onClick={reset} title="Go back to the starting code">
                Reset
              </button>
            </div>
            <div className="actions">
              <button className="btn2" type="button" onClick={() => execute('run')} disabled={Boolean(busy) || !code.trim()} title="Ctrl or Cmd + '">
                {busy === 'run' ? 'Running...' : 'Run'}
              </button>
              <button className="btn2 primary" type="button" onClick={() => execute('submit')} disabled={Boolean(busy) || !code.trim()} title="Ctrl or Cmd + Enter">
                {busy === 'submit' ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
          <div className="editor">
            <CodeEditor key={language} language={language} value={code} onChange={changeCode} fontSize={prefs.fontSize} theme={prefs.theme} />
          </div>
          <div className="subtabs" role="tablist" aria-label="What to run">
            <button type="button" role="tab" aria-selected={tab === 'samples'} className={tab === 'samples' ? 'on' : undefined} onClick={() => setTab('samples')}>
              Run on samples
            </button>
            <button type="button" role="tab" aria-selected={tab === 'custom'} className={tab === 'custom' ? 'on' : undefined} onClick={() => setTab('custom')}>
              Custom input
            </button>
          </div>
          {tab === 'custom' && <textarea className="field mono" rows={3} value={stdin} onChange={(e) => setStdin(e.target.value)} placeholder="Type the input your program should read" aria-label="Custom input" />}
          <OutputPanel result={result} loading={Boolean(busy)} error={error} idle="Run your code to see the output. Submit checks it against every test case." />
        </section>
      </div>
    </>
  );
}
