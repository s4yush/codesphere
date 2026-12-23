import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import RunningTest from '../components/mock/RunningTest';
import Skeleton from '../components/Skeleton';
import { useMeta } from '../hooks/useMeta';
import { capitalize, clock, timeAgo } from '../utils/format';

const LEVELS = ['mixed', 'easy', 'medium', 'hard'];
const MINUTES = [15, 30, 45, 60, 90, 120];

function StartForm({ available, onStarted }) {
  const [level, setLevel] = useState('mixed');
  const [count, setCount] = useState(3);
  const [minutes, setMinutes] = useState(60);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const enough = level === 'mixed' ? available.easy + available.medium + available.hard : available[level];
  const most = Math.min(6, enough);
  const chosen = Math.min(count, most);

  const start = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.startMockTest({ level, count: chosen, minutes });
      onStarted();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <form className="glass panel" onSubmit={start}>
      <h1>Mock test</h1>
      <p className="note">Practice under exam conditions: a few random questions and a clock. Questions you have not solved come first, and hints stay hidden until the test ends.</p>
      <div className="fl2" role="group" aria-label="Level">
        Level
        <div className="chips">
          {LEVELS.map((key) => (
            <button key={key} type="button" className={level === key ? 'on' : undefined} aria-pressed={level === key} onClick={() => setLevel(key)}>
              {capitalize(key)}
              {key !== 'mixed' && <small>{available[key]}</small>}
            </button>
          ))}
        </div>
      </div>
      {most === 0 ? (
        <p className="empty">There are no questions of this level yet.</p>
      ) : (
        <div className="chips">
          <label className="fl2">
            Questions
            <select className="field select" value={chosen} onChange={(e) => setCount(Number(e.target.value))}>
              {Array.from({ length: most }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label className="fl2">
            Time
            <select className="field select" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {MINUTES.map((n) => (
                <option key={n} value={n}>
                  {n} minutes
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <div>
        <button className="btn2 primary" type="submit" disabled={busy || most === 0}>
          {busy ? 'Starting...' : 'Start the test'}
        </button>
      </div>
    </form>
  );
}

export default function MockTests() {
  useMeta('Mock test');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api.mockTests().then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (!data) {
    return (
      <section className="glass panel">
        <h1>Mock test</h1>
        {error ? (
          <div className="actions">
            <p className="err" role="alert">
              {error}
            </p>
            <button className="btn2 slim" type="button" onClick={load}>
              Try again
            </button>
          </div>
        ) : (
          <Skeleton rows={5} tall label="Loading" />
        )}
      </section>
    );
  }

  return (
    <div className="stack">
      {data.running ? <RunningTest key={data.running.id} test={data.running} onEnd={load} /> : <StartForm available={data.available} onStarted={load} />}
      <section className="glass panel">
        <h2>Earlier tests</h2>
        {data.history.length === 0 ? (
          <p className="empty">Your finished tests will be listed here.</p>
        ) : (
          <div className="tablewrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Level</th>
                  <th>Solved</th>
                  <th className="opt">Time used</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.history.map((t) => (
                  <tr key={t.id}>
                    <td>{timeAgo(t.startedAt)}</td>
                    <td>{capitalize(t.level)}</td>
                    <td>
                      {t.solved} / {t.total}
                    </td>
                    <td className="opt">
                      {clock(t.secondsUsed)} of {t.minutes} min
                    </td>
                    <td className="ac">
                      <Link className="btn2 slim" to={`/mock/${t.id}`}>
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
