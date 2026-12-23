import { useState } from 'react';
import { Icon } from '../Icons';
import Verdict from './Verdict';

// The panel under the editor: what to run, and what came out.
export default function Console({ samples, tab, onTab, custom, onCustom, stdin, onStdin, big, onBig, ...verdict }) {
  const [picked, setPicked] = useState(0);
  const sample = samples[picked];

  const start = () => {
    if (!stdin && sample) onStdin(sample.input);
    onCustom(true);
  };

  return (
    <section className="work">
      <div className="whead">
        <div className="subtabs" role="tablist" aria-label="Tests and result">
          <button type="button" role="tab" aria-selected={tab === 'tests'} className={tab === 'tests' ? 'on' : undefined} onClick={() => onTab('tests')}>
            Tests
          </button>
          <button type="button" role="tab" aria-selected={tab === 'result'} className={tab === 'result' ? 'on' : undefined} onClick={() => onTab('result')}>
            Result
          </button>
        </div>
        {onBig && (
          <button type="button" className="icon-btn" aria-label={big ? 'Shrink this panel' : 'Enlarge this panel'} title={big ? 'Shrink' : 'Enlarge'} onClick={onBig}>
            <Icon name={big ? 'shrink' : 'expand'} />
          </button>
        )}
      </div>
      <div className="wbody">
        {tab === 'result' ? (
          <Verdict {...verdict} />
        ) : (
          <div className="result">
            <div className="chips" role="group" aria-label="Input to run">
              {samples.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={`sm${!custom && i === picked ? ' on' : ''}`}
                  aria-pressed={!custom && i === picked}
                  onClick={() => {
                    setPicked(i);
                    onCustom(false);
                  }}
                >
                  Sample {i + 1}
                </button>
              ))}
              <button type="button" className={`sm${custom ? ' on' : ''}`} aria-pressed={custom} onClick={start}>
                <Icon name="edit" /> Your own input
              </button>
            </div>
            {custom ? (
              <>
                <textarea className="field mono" rows={5} value={stdin} onChange={(e) => onStdin(e.target.value)} placeholder="Type the input your program should read" aria-label="Your own input" />
                <p className="note small">Run uses this input now and shows what your program prints.</p>
              </>
            ) : (
              sample && (
                <div className="grid2">
                  <div className="blk">
                    <small>Input</small>
                    <pre>{sample.input === '' ? '(empty)' : sample.input}</pre>
                  </div>
                  <div className="blk">
                    <small>Expected output</small>
                    <pre>{sample.expectedOutput}</pre>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
}
