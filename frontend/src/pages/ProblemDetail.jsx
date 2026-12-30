import { buzz } from '#native';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import ErrorNote from '../components/ErrorNote';
import GuestBar from '../components/GuestBar';
import { Icon } from '../components/Icons';
import RichText from '../components/RichText';
import Skeleton from '../components/Skeleton';
import SvgDefs from '../components/SvgDefs';
import Console from '../components/workspace/Console';
import EditorPanel from '../components/workspace/EditorPanel';
import MockBar from '../components/workspace/MockBar';
import NotesTab from '../components/workspace/NotesTab';
import ProblemDiscussion from '../components/workspace/ProblemDiscussion';
import ProblemSubmissions from '../components/workspace/ProblemSubmissions';
import Split from '../components/workspace/Split';
import Statement from '../components/workspace/Statement';
import WorkHeader from '../components/workspace/WorkHeader';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { useLoad } from '../hooks/useLoad';
import { useMedia } from '../hooks/useMedia';
import { useMeta } from '../hooks/useMeta';
import { capitalize } from '../utils/format';
import { TEMPLATES, loadCode, loadEditorPrefs, loadLanguage, saveCode, saveEditorPrefs, saveLanguage } from '../utils/templates';
import { saveVersion } from '../utils/versions';

// The running mock test, if this problem is one of its questions.
const runningTest = (slug) =>
  api
    .mockTests()
    .then(({ running }) => (running?.problems.some((p) => p.slug === slug) ? running : null))
    .catch(() => null);

export default function ProblemDetail() {
  const { slug } = useParams();
  // Remount per problem so late responses never land on a different one.
  return (
    <div className="deck">
      <SvgDefs />
      <Loaded key={slug} slug={slug} />
    </div>
  );
}

function Loaded({ slug }) {
  const { user } = useAuth();
  const { data, error, retry } = useLoad(
    () => Promise.all([api.problem(slug), user ? runningTest(slug) : null]).then(([problem, test]) => ({ problem, test })),
    [slug, user?.id]
  );
  const plain = data && data.problem.statement.replace(/[`*\s]+/g, ' ').trim().slice(0, 150);
  useMeta(data?.problem.title || 'Problem', plain || null);

  if (error && !data) {
    return (
      <section className="glass panel alone">
        <h1>This problem could not be opened</h1>
        <ErrorNote message={error} onRetry={retry} />
        <div>
          <Link className="btn2" to="/problems">
            Back to problems
          </Link>
        </div>
      </section>
    );
  }
  if (!data) {
    return (
      <div className="alone">
        <Skeleton rows={9} label="Loading the problem" />
      </div>
    );
  }
  return <Workspace key={user?.id || 'guest'} slug={slug} first={data.problem} firstTest={data.test} user={user} />;
}

function Workspace({ slug, first, firstTest, user }) {
  const { toast, ask } = useUI();
  const navigate = useNavigate();
  const small = useMedia('(max-width: 860px)');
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
  const [view, setView] = useState('problem');
  const [big, setBig] = useState('');
  const [tab, setTab] = useState('tests');
  const [custom, setCustom] = useState(false);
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

  // Nobody should lose code by accident, so it is also kept as an earlier version.
  const mayReplace = async (next) => {
    if (!code.trim() || code === next || code === TEMPLATES[language]) return true;
    const yes = await ask({ title: 'Replace your code?', text: 'What is in the editor now stays in your earlier versions.', action: 'Replace' });
    if (yes) saveVersion(draft, { language, code, kind: 'run' });
    return yes;
  };

  const reset = async () => {
    if (await mayReplace(TEMPLATES[language])) changeCode(TEMPLATES[language]);
  };

  const useOther = async (nextLanguage, nextCode) => {
    if (!(await mayReplace(nextCode))) return;
    saveLanguage(nextLanguage);
    saveCode(draft, nextLanguage, nextCode);
    setLanguage(nextLanguage);
    setCode(nextCode);
    setView('code');
  };

  const toggleBookmark = async () => {
    const next = !bookmarked;
    setBookmarked(next);
    try {
      await api.bookmark(slug, next);
      toast(next ? 'Saved' : 'Removed from saved');
    } catch (e) {
      setBookmarked(!next);
      toast(e.message, 'bad');
    }
  };

  const share = () => {
    const name = languages.find((l) => l.id === language)?.name || language;
    navigate(`/discuss/new?problem=${slug}`, { state: { topic: 'solution', title: `${problem.title}: ${name} solution`, body: `Explain your idea here.\n\n\`\`\`${language}\n${code.trimEnd()}\n\`\`\`\n` } });
  };

  const canRun = Boolean(user) && !busy && Boolean(code.trim());
  const execute = async (kind) => {
    if (!canRun) return;
    setBusy(kind);
    setError('');
    setResult(null);
    setTab('result');
    setView('result');
    if (big === 'code') setBig('');
    saveVersion(draft, { language, code, kind });
    try {
      const payload = { language, code };
      if (kind === 'run' && custom) payload.stdin = stdin;
      const data = kind === 'run' ? await api.run(slug, payload) : await api.submit(slug, payload);
      setResult(data);
      buzz((data.report || data.custom).verdict === 'accepted');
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

  const tabs = [
    ['description', 'Description'],
    ...(problem.editorial || problem.editorialLocked ? [['editorial', 'Editorial']] : []),
    ['discussion', problem.discussions ? `Discussion (${problem.discussions})` : 'Discussion'],
    ['submissions', 'Submissions'],
    ['notes', 'Notes']
  ];
  const shown = inTest ? 'description' : side;
  const needsAccount = !user && ['discussion', 'submissions', 'notes'].includes(shown);

  const statement = (
    <section className="work">
      <div className="whead">
        {inTest ? (
          <b className="onetab">Question</b>
        ) : (
          <div className="subtabs scroll" role="tablist" aria-label="Problem">
            {tabs.map(([key, name]) => (
              <button key={key} type="button" role="tab" aria-selected={shown === key} className={shown === key ? 'on' : undefined} onClick={() => setSide(key)}>
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="wbody">
        {/* Kept while another tab is open, so opened hints stay open. */}
        <div className="panelbody" hidden={shown !== 'description'}>
          <div className="wtitle">
            <h1>
              {problem.id}. {problem.title}
            </h1>
            {problem.solved && !inTest && (
              <span className="solvedmark">
                <Icon name="check" /> Solved
              </span>
            )}
            {user && (
              <button type="button" className={`star${bookmarked ? ' on' : ''}`} aria-pressed={bookmarked} aria-label={bookmarked ? 'Remove from saved' : 'Save problem'} title={bookmarked ? 'Remove from saved' : 'Save'} onClick={toggleBookmark}>
                <Icon name="star" />
              </button>
            )}
          </div>
          <div className="meta2">
            <span className={`pill tag t-${problem.difficulty[0]}`}>{capitalize(problem.difficulty)}</span>
            {!inTest &&
              (problem.tags || []).map((t) => (
                <Link key={t} className="tagchip" to={`/problems?tag=${encodeURIComponent(t)}`}>
                  {t}
                </Link>
              ))}
          </div>
          <Statement problem={problem} hideHints={inTest} />
          <dl className="wfacts">
            <div>
              <dt>Accepted</dt>
              <dd>{problem.acceptance === null ? 'No answers yet' : `${problem.acceptance}%`}</dd>
            </div>
            <div>
              <dt>Time limit</dt>
              <dd>{problem.timeLimitMs / 1000} s</dd>
            </div>
            <div>
              <dt>Area</dt>
              <dd>{problem.category}</dd>
            </div>
          </dl>
        </div>
        {needsAccount && <GuestBar text="Create a free account to use this." />}
        {shown === 'editorial' && (problem.editorial ? <RichText text={problem.editorial} /> : <p className="note">The editorial opens after you solve this problem.</p>)}
        {!needsAccount && shown === 'discussion' && <ProblemDiscussion slug={slug} />}
        {!needsAccount && shown === 'submissions' && <ProblemSubmissions key={submitted} slug={slug} onUse={useOther} />}
        {!needsAccount && shown === 'notes' && <NotesTab slug={slug} />}
      </div>
    </section>
  );

  const grow = (name) => (small ? undefined : () => setBig(big === name ? '' : name));
  const editor = (
    <EditorPanel
      draft={draft}
      languages={languages}
      language={language}
      onLanguage={changeLanguage}
      code={code}
      onCode={changeCode}
      onReset={reset}
      onUse={useOther}
      prefs={prefs}
      onPrefs={changePrefs}
      big={big === 'code'}
      onBig={grow('code')}
    />
  );
  const tests = (
    <Console
      samples={problem.samples || []}
      tab={tab}
      onTab={setTab}
      custom={custom}
      onCustom={setCustom}
      stdin={stdin}
      onStdin={setStdin}
      big={big === 'console'}
      onBig={grow('console')}
      result={result}
      busy={busy}
      error={error}
      next={inTest ? '' : problem.next}
      onShare={inTest ? undefined : share}
    />
  );

  return (
    <div className="deckin" onKeyDownCapture={shortcut}>
      <WorkHeader problem={problem} inTest={inTest} busy={busy} canRun={canRun} onRun={() => execute('run')} onSubmit={() => execute('submit')} guest={!user} />
      {test && <MockBar test={test} slug={slug} over={over} onEnd={() => setOver(true)} />}
      {small && (
        <div className="subtabs views" role="tablist" aria-label="Part of the page">
          {[
            ['problem', 'Problem'],
            ['code', 'Code'],
            ['result', 'Tests']
          ].map(([key, name]) => (
            <button key={key} type="button" role="tab" aria-selected={view === key} className={view === key ? 'on' : undefined} onClick={() => setView(key)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <Split
        name="page"
        start={42}
        label="Size of the problem panel"
        only={small ? (view === 'problem' ? 'a' : 'b') : big ? 'b' : ''}
        a={statement}
        b={<Split name="code" start={62} column label="Size of the editor" only={small ? (view === 'result' ? 'b' : 'a') : { code: 'a', console: 'b' }[big] || ''} a={editor} b={tests} />}
      />
    </div>
  );
}
