import { useState } from 'react';
import RichText from '../RichText';

function Section({ title, text }) {
  if (!text) return null;
  return (
    <>
      <h3>{title}</h3>
      <RichText text={text} />
    </>
  );
}

export default function Statement({ problem, hideHints }) {
  const [shown, setShown] = useState(0);
  const hints = hideHints ? [] : problem.hints || [];

  return (
    <>
      <RichText text={problem.statement} />
      <Section title="Input" text={problem.inputFormat} />
      <Section title="Output" text={problem.outputFormat} />
      {problem.constraints && (
        <>
          <h3>Constraints</h3>
          <p className="limits mono">{problem.constraints}</p>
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
          {hints.slice(0, shown).map((hint, i) => (
            <div key={i} className="hint-box">
              <b>Hint {i + 1}</b>
              <RichText text={hint} />
            </div>
          ))}
          {shown < hints.length && (
            <div>
              <button type="button" className="btn2 slim" onClick={() => setShown((n) => n + 1)}>
                Show hint {shown + 1} of {hints.length}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
