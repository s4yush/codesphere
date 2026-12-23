import { useMemo } from 'react';
import { Icon } from './Icons';

// This month, with a mark on every day that has a submission. Days are UTC, like the streak.
export default function MonthCard({ days, streak }) {
  const now = new Date();
  const [year, month, today] = [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()];
  const cells = useMemo(() => {
    const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return Array.from({ length: count }, (_, i) => ({ n: i + 1, done: Boolean(days[new Date(Date.UTC(year, month, i + 1)).toISOString().slice(0, 10)]) }));
  }, [days, year, month]);
  const done = cells.filter((c) => c.done).length;

  return (
    <section className="glass month">
      <div className="ch">
        <h2>{new Date(Date.UTC(year, month, 1)).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h2>
        <span className={`right${streak > 0 ? ' lit' : ''}`} title="Days in a row with a submission">
          <Icon name="flame" /> {streak} {streak === 1 ? 'day' : 'days'}
        </span>
      </div>
      <div className="days" role="img" aria-label={`${done} active days this month`}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((name, i) => (
          <small key={i}>{name}</small>
        ))}
        {cells.map(({ n, done: active }) => (
          <span key={n} className={[active && 'done', n === today && 'today', n > today && 'later'].filter(Boolean).join(' ') || undefined} style={n === 1 ? { gridColumnStart: new Date(Date.UTC(year, month, 1)).getUTCDay() + 1 } : undefined}>
            {n}
          </span>
        ))}
      </div>
    </section>
  );
}
