export default function Progress({ done, total, label }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="bar" role="progressbar" aria-label={label} aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}>
      <i style={{ width: `${percent}%` }} />
    </div>
  );
}
