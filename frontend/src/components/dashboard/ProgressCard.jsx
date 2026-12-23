import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../Icons';
import { smooth } from '../Sparkline';
import { niceScale } from '../../utils/format';

const RANGES = ['7D', '1M', '3M', '1Y', 'All'];
const PAD = { left: 46, right: 14, top: 14, bottom: 34 };

export default function ProgressCard({ points, range, onRange }) {
  const box = useRef(null);
  const [width, setWidth] = useState(753);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(300, Math.min(900, Math.round(entry.contentRect.width)))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const height = width < 480 ? 200 : 190;
  const geometry = useMemo(() => {
    const values = points.map((p) => p.solved);
    const { top, step } = niceScale(Math.max(0, ...values));
    const innerW = width - PAD.left - PAD.right;
    const innerH = height - PAD.top - PAD.bottom;
    const xy = values.map((v, i) => [
      PAD.left + (values.length > 1 ? (i * innerW) / (values.length - 1) : innerW / 2),
      PAD.top + innerH - (v / top) * innerH
    ]);
    const ticks = Array.from({ length: 5 }, (_, i) => i * step);
    const gaps = width < 480 ? 2 : 4;
    const labelIdx = [...new Set(Array.from({ length: gaps + 1 }, (_, k) => Math.round((k * (values.length - 1)) / gaps)))];
    const peak = values.indexOf(Math.max(...values));
    return { values, top, innerH, xy, ticks, labelIdx, peak, baseline: PAD.top + innerH };
  }, [points, width, height]);

  const { values, top, innerH, xy, ticks, labelIdx, peak, baseline } = geometry;
  const active = hover ?? (values[peak] > 0 ? peak : null);
  const line = xy.length > 1 ? smooth(xy) : '';
  const last = xy[xy.length - 1];

  return (
    <div className="glass">
      <div className="ch">
        <Icon name="analytics" />
        Your Progress Overview
        <div className="tabs" role="tablist">
          {RANGES.map((key) => (
            <button key={key} type="button" className={key === range ? 'on' : undefined} onClick={() => onRange(key)}>
              {key}
            </button>
          ))}
        </div>
      </div>
      <div className="chart" ref={box} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Problems solved over time">
          {ticks.map((tick) => {
            const y = baseline - (tick / top) * innerH;
            return (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} stroke="rgba(120,130,240,.18)" strokeDasharray="2 5" />
                <text x={PAD.left - 14} y={y + 4} textAnchor="end" fill="#c4c8ec" fontSize="13">
                  {tick}
                </text>
              </g>
            );
          })}
          {line && (
            <>
              <path d={`${line}L${last[0]} ${baseline}L${xy[0][0]} ${baseline}Z`} fill="url(#gArea)" />
              <path d={line} fill="none" stroke="url(#gLine)" strokeWidth="2.6" style={{ filter: 'drop-shadow(0 0 6px #7d62f6)' }} />
            </>
          )}
          {xy.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="5" fill="#141846" stroke="#c9bcff" strokeWidth="2" onMouseEnter={() => setHover(i)} />
          ))}
          {labelIdx.map((i, k) => (
            <text key={i} x={xy[i][0]} y={height - 8} textAnchor={k === 0 ? 'start' : k === labelIdx.length - 1 ? 'end' : 'middle'} fill="#c4c8ec" fontSize="13">
              {points[i].label}
            </text>
          ))}
        </svg>
        {xy[active] && (
          <div className="tip" style={{ left: xy[active][0] + 18, top: xy[active][1] + 8 }}>
            <b>{values[active]} Solved</b>
            {points[active].label}
          </div>
        )}
      </div>
    </div>
  );
}
