import { Icon } from '../Icons';
import { compact } from '../../utils/format';

const RADIUS = 56;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SEGMENTS = [
  ['easy', 'Easy', 'gEasy', '#22d3a0'],
  ['medium', 'Medium', 'gMed', '#2f9bf0'],
  ['hard', 'Hard', 'gHard', '#8a5cf6']
];

export default function DistributionCard({ distribution }) {
  const { total } = distribution;
  let offset = 0;
  const arcs = SEGMENTS.map(([key, label, gradient, color]) => {
    const share = total ? distribution[key] / total : 0;
    const length = share * CIRCUMFERENCE;
    const gap = share > 0 && share < 1 ? 3 : 0;
    const arc = { key, label, gradient, color, percent: Math.round(share * 100), length: Math.max(0, length - gap), offset };
    offset += length;
    return arc;
  });

  return (
    <div className="glass">
      <div className="ch">
        <Icon name="grid" />
        Problem Distribution
      </div>
      <div className="dist">
        <svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="Problems by difficulty">
          <g fill="none" strokeWidth="22" transform="rotate(-90 75 75)">
            <circle cx="75" cy="75" r={RADIUS} stroke="#171b4a" />
            {arcs
              .filter((arc) => arc.length > 0)
              .map((arc) => (
                <circle key={arc.key} cx="75" cy="75" r={RADIUS} stroke={`url(#${arc.gradient})`} strokeDasharray={`${arc.length} ${CIRCUMFERENCE}`} strokeDashoffset={-arc.offset} />
              ))}
          </g>
          <text x="75" y="77" textAnchor="middle" fill="#fff" fontSize="24" fontWeight="700">
            {compact(total)}
          </text>
          <text x="75" y="96" textAnchor="middle" fill="#c4c8ec" fontSize="13">
            Total
          </text>
        </svg>
        <div className="legend">
          {arcs.map((arc) => (
            <div key={arc.key} style={{ color: arc.color }}>
              <i style={{ background: arc.color }} />
              <span className="lt">{arc.label}</span>
              <span>{arc.percent}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
