import { capitalize } from '../utils/format';

const LEVELS = ['easy', 'medium', 'hard'];
const R = 62;
const FULL = 2 * Math.PI * R;
const GAP = 7;

// One arc per difficulty, as long as its share of the problems. The filled part is solved.
export default function SolvedRing({ solved, available, active = '', onPick }) {
  let start = 0;
  const arcs = LEVELS.filter((key) => available[key] > 0).map((key, i, shown) => {
    const room = FULL - (shown.length > 1 ? shown.length * GAP : 0);
    const length = (available[key] / available.total) * room;
    const arc = { key, start, length, done: (solved[key] / available[key]) * length };
    start += length + (shown.length > 1 ? GAP : 0);
    return arc;
  });
  const Row = onPick ? 'button' : 'div';

  return (
    <div className="ring">
      <svg viewBox="0 0 150 150" role="img" aria-label={`${solved.total} of ${available.total} problems solved`}>
        <g fill="none" strokeWidth="7" strokeLinecap="round" transform="rotate(-90 75 75)">
          {arcs.map((arc) => (
            <g key={arc.key} stroke={`var(--${arc.key})`}>
              <circle cx="75" cy="75" r={R} opacity=".22" strokeDasharray={`${arc.length} ${FULL}`} strokeDashoffset={-arc.start} />
              {arc.done > 0 && <circle cx="75" cy="75" r={R} strokeDasharray={`${arc.done} ${FULL}`} strokeDashoffset={-arc.start} />}
            </g>
          ))}
        </g>
        <text x="75" y="80" textAnchor="middle" className="big">
          {solved.total}
        </text>
        <text x="75" y="98" textAnchor="middle" className="sub">
          of {available.total} solved
        </text>
      </svg>
      <div className="levels">
        {LEVELS.map((key) => (
          <Row key={key} {...(onPick ? { type: 'button', onClick: () => onPick(key), 'aria-pressed': active === key, className: active === key ? 'on' : undefined } : {})}>
            <span className={`tag t-${key[0]}`}>{capitalize(key)}</span>
            <span className="num">
              {solved[key]}
              <small>/{available[key]}</small>
            </span>
          </Row>
        ))}
      </div>
    </div>
  );
}
