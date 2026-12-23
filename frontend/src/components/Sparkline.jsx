import { useId } from 'react';

const smooth = (points) => {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mid = (x0 + x1) / 2;
    d += `C${mid} ${y0} ${mid} ${y1} ${x1} ${y1}`;
  }
  return d;
};

export default function Sparkline({ values, color }) {
  const id = useId();
  if (!values || values.length < 2) return null;
  const w = 140;
  const h = 50;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values.map((v, i) => [(i * w) / (values.length - 1), h - 5 - ((v - min) / (max - min || 1)) * (h - 12)]);
  const line = smooth(points);
  return (
    <svg className="sp" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${w} ${h}L0 ${h}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.2" style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
    </svg>
  );
}

export { smooth };
