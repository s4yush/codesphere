const stops = (items) => items.map(([offset, color, opacity], i) => <stop key={i} offset={offset} stopColor={color} stopOpacity={opacity ?? 1} />);

export default function SvgDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="gT" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#e6f0ff'], [1, '#7fb0ff']])}</linearGradient>
        <linearGradient id="gL" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#7aa6ff'], [1, '#3f57d8']])}</linearGradient>
        <linearGradient id="gR" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#4f7cf0'], [1, '#2a2fa8']])}</linearGradient>
        <linearGradient id="gRing" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#5b6bff', 0.2], [0.5, '#bcd0ff'], [1, '#6a5cff', 0.3]])}</linearGradient>
        <radialGradient id="gGlow">{stops([[0, '#6f8cff', 0.9], [1, '#6f8cff', 0]])}</radialGradient>
        <linearGradient id="gEasy" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#2be0a0'], [1, '#18b7d4']])}</linearGradient>
        <linearGradient id="gMed" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#2f8bf0'], [1, '#4aa3ff']])}</linearGradient>
        <linearGradient id="gHard" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#8a5cf6'], [1, '#5a46e6']])}</linearGradient>
        <linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#7c5cf6', 0.55], [1, '#7c5cf6', 0]])}</linearGradient>
        <linearGradient id="gLine" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#7d62f6'], [1, '#9a7cff']])}</linearGradient>
        <linearGradient id="gBrand" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#8e6bff'], [1, '#3f7bff']])}</linearGradient>
        <linearGradient id="gRock" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#ff9a52'], [1, '#ef4455']])}</linearGradient>
        <linearGradient id="gGold" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#ffd86a'], [1, '#d98a12']])}</linearGradient>
        <linearGradient id="gSil" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#eef0ff'], [1, '#8b91c0']])}</linearGradient>
        <linearGradient id="gBro" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#ffb070'], [1, '#c8581e']])}</linearGradient>
      </defs>
    </svg>
  );
}
