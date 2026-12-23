const stops = (items) => items.map(([offset, color, opacity], i) => <stop key={i} offset={offset} stopColor={color} stopOpacity={opacity ?? 1} />);

export default function SvgDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="gBrand" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#8e6bff'], [1, '#3f7bff']])}</linearGradient>
        <linearGradient id="gGold" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#ffd86a'], [1, '#d98a12']])}</linearGradient>
        <linearGradient id="gSil" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#eef0ff'], [1, '#8b91c0']])}</linearGradient>
        <linearGradient id="gBro" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#ffb070'], [1, '#c8581e']])}</linearGradient>
      </defs>
    </svg>
  );
}
