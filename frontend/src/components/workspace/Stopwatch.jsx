import { useEffect, useRef, useState } from 'react';
import { clock } from '../../utils/format';
import { Icon } from '../Icons';

export default function Stopwatch() {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const before = useRef(0);

  // Counted from the clock, because timers slow down in a hidden tab.
  useEffect(() => {
    if (!running) return undefined;
    const from = Date.now();
    const base = before.current;
    const timer = setInterval(() => {
      before.current = base + (Date.now() - from) / 1000;
      setSeconds(Math.floor(before.current));
    }, 250);
    return () => clearInterval(timer);
  }, [running]);

  const label = running ? 'Pause the stopwatch' : 'Start the stopwatch';
  return (
    <span className="watch">
      <button type="button" className="icon-btn" aria-label={label} title={label} onClick={() => setRunning(!running)}>
        <Icon name={running ? 'pause' : 'clock'} />
      </button>
      {(running || seconds > 0) && <span className="num">{clock(seconds)}</span>}
      {!running && seconds > 0 && (
        <button
          type="button"
          className="icon-btn"
          aria-label="Reset the stopwatch"
          title="Reset"
          onClick={() => {
            before.current = 0;
            setSeconds(0);
          }}
        >
          <Icon name="reset" />
        </button>
      )}
    </span>
  );
}
