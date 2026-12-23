import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { Icon } from '../components/Icons';
import Progress from '../components/Progress';
import Skeleton from '../components/Skeleton';
import { useMeta } from '../hooks/useMeta';
import { capitalize } from '../utils/format';

function Step({ step, number, current }) {
  const done = step.total > 0 && step.solved === step.total;
  const heading = (
    <span>
      <b>{step.title}</b>
      <small>{step.summary}</small>
    </span>
  );
  return (
    <li className={done ? 'done' : current ? 'now' : undefined}>
      <span className="node">{done ? <Icon name="tick" /> : number}</span>
      {step.total === 0 ? (
        <div className="step">
          <div className="stephead">
            {heading}
            <span className="cat">No questions yet</span>
          </div>
        </div>
      ) : (
        <details className="step" open={current}>
          <summary className="stephead">
            {heading}
            <span className="cat">
              {step.solved} / {step.total}
            </span>
            <Progress done={step.solved} total={step.total} label={`${step.title}: ${step.solved} of ${step.total} solved`} />
          </summary>
          <ul className="plist simple">
            {step.problems.map((p) => (
              <li key={p.slug}>
                <span className={`st${p.solved ? ' done' : ''}`} title={p.solved ? 'Solved' : 'Not solved'}>
                  {p.solved && <Icon name="tick" />}
                </span>
                <Link to={`/problems/${p.slug}`}>{p.title}</Link>
                <span className={`tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

export default function Roadmap() {
  useMeta('Roadmap');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setError('');
    api.roadmap().then(setData).catch((e) => setError(e.message));
  }, [attempt]);

  const current = data?.steps.findIndex((step) => step.solved < step.total);
  const next = data?.steps[current]?.problems.find((p) => !p.solved);

  return (
    <section className="glass panel">
      <div className="th">
        <h1>Roadmap</h1>
        {next && (
          <Link className="btn2 primary" to={`/problems/${next.slug}`}>
            Continue: {next.title} <Icon name="arrow" />
          </Link>
        )}
      </div>
      <p className="note">Work through the topics from top to bottom. Every topic builds on the ones before it.</p>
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
      {!data && !error && <Skeleton rows={5} tall label="Loading the roadmap" />}
      {data && (
        <>
          <div className="total">
            <span>
              {data.solved} of {data.total} solved
            </span>
            <Progress done={data.solved} total={data.total} label="Roadmap progress" />
          </div>
          <ol className="road">
            {data.steps.map((step, i) => (
              <Step key={step.key} step={step} number={i + 1} current={i === current} />
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
