import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { VERDICTS, usage } from '../../utils/format';
import { Icon } from '../Icons';
import SpeedCard from './SpeedCard';

function Block({ label, text, other }) {
  const lines = text ? text.replace(/\n$/, '').split('\n') : [];
  const compare = other === undefined ? null : other.replace(/\n$/, '').split('\n');
  return (
    <div className="blk">
      <small>{label}</small>
      <pre>
        {lines.length === 0
          ? '(empty)'
          : lines.map((line, i) => (
              <span key={i} className={compare && line.trimEnd() !== (compare[i] ?? '').trimEnd() ? 'diff' : undefined}>
                {line}
                {i < lines.length - 1 && '\n'}
              </span>
            ))}
      </pre>
    </div>
  );
}

function Waiting({ kind }) {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const from = performance.now();
    const timer = setInterval(() => setMs(performance.now() - from), 90);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="waiting" role="status" aria-label={kind === 'submit' ? 'Checking your answer' : 'Running your code'}>
      <span className="pulse" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <b>{kind === 'submit' ? 'Checking every test case' : 'Running your code'}</b>
      <span className="num" aria-hidden="true">
        {(ms / 1000).toFixed(1)} s
      </span>
    </div>
  );
}

export default function Verdict({ result, busy, error, next, onShare }) {
  const cases = result?.report?.cases || [];
  const firstBad = cases.findIndex((c) => c.verdict !== 'accepted');
  const [picked, setPicked] = useState(0);
  useEffect(() => setPicked(Math.max(0, firstBad)), [result, firstBad]);

  if (busy) return <Waiting kind={busy} />;
  if (error) {
    return (
      <p className="err" role="alert">
        {error}
      </p>
    );
  }
  if (!result) return <p className="empty">Run your code to see its output here. Submit checks it against every test case.</p>;

  if (result.mode === 'custom') {
    const { custom } = result;
    const fine = custom.verdict === 'accepted';
    return (
      <div className="result">
        <div className="vhead">
          <h2 className={fine ? 'ok' : 'err'}>{fine ? 'Finished' : VERDICTS[custom.verdict] || custom.verdict}</h2>
          <span className="num">{usage(custom)}</span>
        </div>
        {custom.stdout !== '' && <Block label="Output" text={custom.stdout} />}
        {custom.stderr !== '' && <Block label="Error" text={custom.stderr} />}
        {custom.stdout === '' && custom.stderr === '' && <p className="empty">The program printed nothing.</p>}
      </div>
    );
  }

  const { report } = result;
  const good = report.verdict === 'accepted';
  const submitted = result.mode === 'submit';
  const test = cases[picked];
  return (
    <div className="result" role="status">
      <div className="vhead">
        <h2 className={good ? 'ok' : 'err'}>{good && !submitted ? 'Samples passed' : VERDICTS[report.verdict] || report.verdict}</h2>
        <span>
          {report.passed} of {report.total} tests passed
        </span>
        {!(good && submitted) && <span className="num">{usage(report)}</span>}
      </div>
      {good && submitted && (
        <>
          <SpeedCard id={result.submissionId} />
          {(onShare || next) && (
            <div className="actions">
              {next && (
                <Link className="btn2 slim primary" to={`/problems/${next}`}>
                  Next problem <Icon name="arrow" />
                </Link>
              )}
              {onShare && (
                <button type="button" className="btn2 slim" onClick={onShare}>
                  <Icon name="share" /> Share your solution
                </button>
              )}
            </div>
          )}
        </>
      )}
      {good && !submitted && <p className="note small">Press Submit to check the hidden tests too.</p>}
      {report.error && <Block label={report.verdict === 'compile_error' ? 'Compiler output' : 'Details'} text={report.error} />}
      {cases.length > 0 && !(good && submitted) && (
        <>
          <div className="chips" role="tablist" aria-label="Tests">
            {cases.map((c, i) => (
              <button key={c.index} type="button" role="tab" aria-selected={i === picked} className={`sm${i === picked ? ' on' : ''}`} onClick={() => setPicked(i)}>
                <i className={`dot ${c.verdict === 'accepted' ? 'good' : 'bad'}`} aria-label={c.verdict === 'accepted' ? 'Passed' : 'Failed'} role="img" />
                Test {c.index}
              </button>
            ))}
          </div>
          {test && test.hidden && <p className="note small">Test {test.index} is hidden, so only its result is shown: {(VERDICTS[test.verdict] || test.verdict).toLowerCase()}.</p>}
          {test && !test.hidden && (
            <>
              <Block label="Input" text={test.input} />
              <div className="grid2">
                <Block label="Your output" text={test.actual} other={test.expected} />
                <Block label="Expected" text={test.expected} />
              </div>
              {test.stderr && <Block label="Error" text={test.stderr} />}
            </>
          )}
        </>
      )}
    </div>
  );
}
