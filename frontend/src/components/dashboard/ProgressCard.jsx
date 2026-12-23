import { useEffect, useMemo, useRef, useState } from 'react';
import { smooth } from '../../utils/curve';
import { niceScale } from '../../utils/format';

const RANGES = [
  ['7D', '7 days'],
  ['1M', '1 month'],
  ['3M', '3 months'],
  ['1Y', '1 year'],
  ['All', 'All']
];
const PAD = { left: 34, right: 16, top: 14, bottom: 28 };
const HEIGHT = 220;

export default function ProgressCard({ points, range, onRange }) {
  const box = useRef(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const { values, xy, ticks, labels, base, yOf } = useMemo(() => {
    const solved = points.map((p) => p.solved);
    const { top, step } = niceScale(Math.max(0, ...solved));
    const wide = width - PAD.left - PAD.right;
    const bottom = HEIGHT - PAD.bottom;
    const y = (v) => bottom - (v / top) * (bottom - PAD.top);
    const gaps = Math.min(solved.length - 1, width < 480 ? 2 : 4) || 1;
    return {
      values: solved,
      base: bottom,
      yOf: y,
      xy: solved.map((v, i) => [PAD.left + (solved.length > 1 ? (i * wide) / (solved.length - 1) : wide / 2), y(v)]),
      ticks: Array.from({ length: 5 }, (_, i) => i * step),
      labels: [...new Set(Array.from({ length: gaps + 1 }, (_, k) => Math.round((k * (solved.length - 1)) / gaps)))]
    };
  }, [points, width]);

  const move = (event) => {
    const x = event.clientX - box.current.getBoundingClientRect().left;
    setHover(xy.reduce((best, p, i) => (Math.abs(p[0] - x) < Math.abs(xy[best][0] - x) ? i : best), 0));
  };
  const line = xy.length > 1 ? smooth(xy) : '';
  const at = hover !== null && xy[hover];

  return (
    <section className="glass">
      <div className="ch">
        <h2>Problems solved</h2>
        <div className="subtabs right" role="group" aria-label="Period">
          {RANGES.map(([key, name]) => (
            <button key={key} type="button" className={key === range ? 'on' : undefined} aria-pressed={key === range} onClick={() => onRange(key)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="chart">
        <div ref={box} onPointerMove={move} onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={`Problems solved over time, ${values.reduce((sum, v) => sum + v, 0)} in total`}>
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={yOf(tick)} y2={yOf(tick)} stroke="var(--line)" />
                <text x={PAD.left - 10} y={yOf(tick) + 4} textAnchor="end">
                  {tick}
                </text>
              </g>
            ))}
            {line && (
              <>
                <path d={`${line}L${xy.at(-1)[0]} ${base}L${xy[0][0]} ${base}Z`} fill="var(--soft)" />
                <path d={line} fill="none" stroke="var(--solid)" strokeWidth="2" />
              </>
            )}
            {at && (
              <>
                <line x1={at[0]} x2={at[0]} y1={PAD.top} y2={base} stroke="var(--line2)" />
                <circle cx={at[0]} cy={at[1]} r="5" fill="var(--solid)" stroke="var(--card)" strokeWidth="2" />
              </>
            )}
            {labels.map((i, k) => (
              <text key={i} x={xy[i][0]} y={HEIGHT - 6} textAnchor={k === 0 ? 'start' : k === labels.length - 1 ? 'end' : 'middle'}>
                {points[i].label}
              </text>
            ))}
          </svg>
          {at && points[hover] && (
            <div className="tip" style={{ left: Math.max(50, Math.min(width - 50, at[0])), top: at[1] }}>
              <b>{values[hover]} solved</b>
              {points[hover].label}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
