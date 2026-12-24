import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { languageName, megabytes } from '../../utils/format';
import { Icon } from '../Icons';

const KINDS = {
  runtime: { name: 'Runtime', icon: 'clock', show: (n) => `${n} ms`, less: 'faster' },
  memory: { name: 'Memory', icon: 'chip', show: megabytes, less: 'less' }
};

function Card({ kind, measure, picked, onPick }) {
  const { name, icon, show } = KINDS[kind];
  return (
    <button type="button" className={picked ? 'on' : undefined} aria-pressed={picked} onClick={onPick}>
      <span>
        <Icon name={icon} /> {name}
      </span>
      <span>
        <b className="num">{show(measure.value)}</b>
        {measure.beats !== null && (
          <span>
            Beats <b className="num">{measure.beats}%</b>
          </span>
        )}
        {measure.best && <span className="vd ok">Best so far</span>}
      </span>
    </button>
  );
}

function Chart({ kind, measure }) {
  const [hover, setHover] = useState(null);
  const { show } = KINDS[kind];
  const { bars } = measure;
  const count = (bar) => bar.people + (bar.mine ? 1 : 0);
  const most = Math.max(...bars.map(count));
  const range = ({ from, to }) => (show(from) === show(to) ? show(from) : `${show(from)} to ${show(to)}`);
  return (
    <>
      <div className="speedbars" onPointerLeave={() => setHover(null)}>
        {bars.map((bar, i) => (
          <span key={bar.from} className={bar.mine ? 'mine' : undefined} onPointerEnter={() => setHover(i)}>
            <i style={{ height: `${(count(bar) / most) * 100}%` }} />
          </span>
        ))}
        {bars[hover] && (
          <div className="tip" style={{ left: `${((hover + 0.5) / bars.length) * 100}%`, top: 0 }}>
            <b>
              {count(bars[hover])} {count(bars[hover]) === 1 ? 'person' : 'people'}
            </b>
            {range(bars[hover])}
            {bars[hover].mine ? ', with you' : ''}
          </div>
        )}
      </div>
      <div className="speedaxis">
        <span className="num">{show(bars[0].from)}</span>
        <span>
          <i /> You: <span className="num">{show(measure.value)}</span>
        </span>
        <span className="num">{show(bars.at(-1).to)}</span>
      </div>
    </>
  );
}

function progress(kind, { value, previous }) {
  if (previous === null) return '';
  const { show, less } = KINDS[kind];
  if (value < previous) return ` ${show(previous - value)} ${less} than your best earlier answer.`;
  return value === previous ? ' The same as your best earlier answer.' : ` Your best earlier answer needed ${show(previous)}.`;
}

// Time and memory of an accepted answer, next to everyone else's best in the same language.
export default function SpeedCard({ id }) {
  const [speed, setSpeed] = useState(null);
  const [kind, setKind] = useState('runtime');
  useEffect(() => {
    let active = true;
    api.speed(id).then((data) => active && setSpeed(data)).catch(() => null);
    return () => {
      active = false;
    };
  }, [id]);

  if (!speed) return <div className="speed" />;
  const measured = speed.memory.value > 0;
  const measure = speed[kind];
  const people = `${speed.people} other ${speed.people === 1 ? 'person' : 'people'}`;
  return (
    <div className="speed">
      <div className="measures">
        {Object.keys(KINDS).map((key) => (key === 'runtime' || measured) && <Card key={key} kind={key} measure={speed[key]} picked={measured && key === kind} onPick={() => setKind(key)} />)}
      </div>
      {measure.bars.length > 0 && <Chart kind={kind} measure={measure} />}
      <p className="note small">
        {!measured
          ? 'This answer is from before memory was measured, so it is not compared.'
          : speed.people > 0
            ? `Compared with the best ${languageName(speed.language)} answer of ${people}.`
            : `You are the first to solve this in ${languageName(speed.language)}. The comparison starts with the next person.`}
        {progress(kind, measure)}
      </p>
    </div>
  );
}
