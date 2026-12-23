import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import CodeEditor from '../components/CodeEditor';
import { Icon } from '../components/Icons';
import LanguageSelect from '../components/LanguageSelect';
import OutputPanel from '../components/OutputPanel';
import { useMeta } from '../hooks/useMeta';
import { capitalize } from '../utils/format';
import { loadCode, loadEditorPrefs, loadLanguage, saveCode, saveEditorPrefs, saveLanguage } from '../utils/templates';

export default function ProblemDetail() {
  const { slug } = useParams();
  // Remount per problem so late responses never land on a different one.
  return <Workspace key={slug} slug={slug} />;
}

function Workspace({ slug }) {
  const [problem, setProblem] = useState(null);
  const [languages, setLanguages] = useState([]);
  const [language, setLanguage] = useState(loadLanguage);
  const [prefs, setPrefs] = useState(loadEditorPrefs);
  const [code, setCode] = useState(() => loadCode(slug, language));
  const [tab, setTab] = useState('samples');
  const [stdin, setStdin] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState('');
  const [hintCount, setHintCount] = useState(0);
  const [bookmarked, setBookmarked] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadError('');
    api
      .problem(slug)
      .then((data) => {
        if (!active) return;
        setProblem(data);
        setBookmarked(data.bookmarked);
      })
      .catch((e) => active && setLoadError(e.message));
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  useEffect(() => {
    api.languages().then(setLanguages).catch(() => setLanguages([]));
  }, [attempt]);

  const changeLanguage = (next) => {
    saveLanguage(next);
    setLanguage(next);
    setCode(loadCode(slug, next));
  };

  const changePrefs = (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveEditorPrefs(next);
  };

  const changeCode = useCallback(
    (next) => {
      setCode(next);
      saveCode(slug, language, next);
    },
    [slug, language]
  );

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
    setBusy(kind);
    setError('');
    setResult(null);
    try {
      const payload = { language, code };
      if (kind === 'run' && tab === 'custom') payload.stdin = stdin;
      const data = kind === 'run' ? await api.run(slug, payload) : await api.submit(slug, payload);
      setResult(data);
      if (kind === 'submit' && data.report.verdict === 'accepted') api.problem(slug).then(setProblem).catch(() => null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };

  useMeta(problem?.title || 'Problem');

  if (loadError) {
    return (
      <div className="glass panel">
        <p className="err">{loadError}</p>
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
  if (!problem) return <p className="empty">Loading problem...</p>;

  const hints = problem.hints || [];

  return (
    <div className="solve">
      <section className="glass panel statement">
        <Link className="back" to="/problems">
          All problems
        </Link>
        <div className="th">
          <h1>{problem.title}</h1>
          <button type="button" className={`star${bookmarked ? ' on' : ''}`} aria-pressed={bookmarked} aria-label={bookmarked ? 'Remove from saved' : 'Save problem'} onClick={toggleBookmark}>
            <Icon name="star" />
          </button>
        </div>
        <div className="meta2">
          <span className={`tag t-${problem.difficulty[0]}`}>{capitalize(problem.difficulty)}</span>
          <span className="cat">{problem.category}</span>
          <span className="cat">{problem.timeLimitMs} ms</span>
          {(problem.tags || []).map((t) => (
            <Link key={t} className="tagchip" to={`/problems?tag=${encodeURIComponent(t)}`}>
              {t}
            </Link>
          ))}
        </div>
        <p className="body">{problem.statement}</p>
        {problem.inputFormat && (
          <>
            <h3>Input</h3>
            <p className="body">{problem.inputFormat}</p>
          </>
        )}
        {problem.outputFormat && (
          <>
            <h3>Output</h3>
            <p className="body">{problem.outputFormat}</p>
          </>
        )}
        {problem.constraints && (
          <>
            <h3>Constraints</h3>
            <p className="body mono">{problem.constraints}</p>
          </>
        )}
        {(problem.samples || []).map((sample, i) => (
          <div className="sample" key={sample.id}>
            <h3>Sample {i + 1}</h3>
            <div className="grid2">
              <div className="blk">
                <small>Input</small>
                <pre>{sample.input === '' ? '(empty)' : sample.input}</pre>
              </div>
              <div className="blk">
                <small>Output</small>
                <pre>{sample.expectedOutput}</pre>
              </div>
            </div>
          </div>
        ))}
        {hints.length > 0 && (
          <div className="hints">
            <h3>Hints</h3>
            {hints.slice(0, hintCount).map((hint, i) => (
              <p key={i} className="hint-box">
                <b>Hint {i + 1}.</b> {hint}
              </p>
            ))}
            {hintCount < hints.length && (
              <button type="button" className="btn2" onClick={() => setHintCount((n) => n + 1)}>
                Show hint {hintCount + 1} of {hints.length}
              </button>
            )}
          </div>
        )}
        {problem.editorial && (
          <details className="hint-box">
            <summary>Editorial</summary>
            <p className="body">{problem.editorial}</p>
          </details>
        )}
        {problem.editorialLocked && <p className="note">The editorial unlocks after you solve this problem.</p>}
      </section>

      <section className="glass panel workspace">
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
              <option value="hc-black">High contrast</option>
            </select>
          </div>
          <div className="actions">
            <button className="btn2" type="button" onClick={() => execute('run')} disabled={Boolean(busy) || !code.trim()}>
              {busy === 'run' ? 'Running...' : 'Run'}
            </button>
            <button className="btn2 primary" type="button" onClick={() => execute('submit')} disabled={Boolean(busy) || !code.trim()}>
              {busy === 'submit' ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </div>
        <div className="editor">
          <CodeEditor key={language} language={language} value={code} onChange={changeCode} fontSize={prefs.fontSize} theme={prefs.theme} />
        </div>
        <div className="subtabs" role="tablist">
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
  );
}
