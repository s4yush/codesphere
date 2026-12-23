import { useEffect, useState } from 'react';
import { api } from '../../api/client';

const FEW = 5;

// Shows how an accepted answer compares with other people's fastest ones in the same language.
export default function SpeedCard({ id }) {
  const [speed, setSpeed] = useState(null);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    let active = true;
    api.speed(id).then((data) => active && setSpeed(data)).catch(() => null);
    return () => {
      active = false;
    };
  }, [id]);

  if (!speed) return null;
  if (speed.people < FEW) {
    return (
      <p className="note small">
        {speed.people === 0 ? 'You are the first to solve this in this language.' : `${speed.people} other ${speed.people === 1 ? 'person has' : 'people have'} solved this in this language.`} A speed comparison appears once {FEW} others have.
      </p>
    );
  }
  const most = Math.max(...speed.bars.map((bar) => bar.people), 1);
  return (
    <div className="speed">
      <p>
        Faster than <b>{speed.fasterThan}%</b> of {speed.people} people
      </p>
      <div className="speedbars" onPointerLeave={() => setHover(null)}>
        {speed.bars.map((bar, i) => (
          <span key={bar.from} className={bar.mine ? 'mine' : undefined} onPointerEnter={() => setHover(i)}>
            <i style={{ height: `${Math.max(bar.people > 0 || bar.mine ? 4 : 0, (bar.people / most) * 100)}%` }} />
          </span>
        ))}
        {hover !== null && (
          <div className="tip" style={{ left: `${((hover + 0.5) / speed.bars.length) * 100}%`, top: 0 }}>
            <b>
              {speed.bars[hover].people} {speed.bars[hover].people === 1 ? 'person' : 'people'}
            </b>
            {speed.bars[hover].from === speed.bars[hover].to ? speed.bars[hover].from : `${speed.bars[hover].from} to ${speed.bars[hover].to}`} ms{speed.bars[hover].mine ? ', you are here' : ''}
          </div>
        )}
      </div>
      <div className="speedaxis">
        <span className="num">{speed.bars[0].from} ms</span>
        <span>
          <i /> You: <span className="num">{speed.runtimeMs} ms</span>
        </span>
        <span className="num">{speed.bars.at(-1).to} ms</span>
      </div>
    </div>
  );
}
