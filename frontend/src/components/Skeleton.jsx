// Grey bars in the shape of what is loading.
export default function Skeleton({ rows = 5, tall = false, label = 'Loading' }) {
  return (
    <div className={`sk${tall ? ' tall' : ''}`} role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <i key={i} style={tall ? undefined : { width: `${[96, 82, 90, 64, 76][i % 5]}%` }} />
      ))}
    </div>
  );
}
