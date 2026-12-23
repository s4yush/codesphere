import { useEffect, useMemo, useRef, useState } from 'react';

const DAY = 86400000;
const CELL = 14;
const key = (time) => new Date(time).toISOString().slice(0, 10);
const level = (n) => (n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4);

// One square per day, one column per week. Days are counted in UTC, like the streak.
export default function Heatmap({ calendar, streak }) {
  const [hover, setHover] = useState(null);
  const scroll = useRef(null);

  const { weeks, months } = useMemo(() => {
    const today = Math.floor(Date.now() / DAY) * DAY;
    const first = today - (new Date(today).getUTCDay() + 52 * 7) * DAY;
    const columns = Array.from({ length: 53 }, (_, w) =>
      Array.from({ length: 7 }, (__, d) => first + (w * 7 + d) * DAY)
        .filter((time) => time <= today)
        .map((time) => ({ day: key(time), n: calendar.days[key(time)] || 0 }))
    );
    const names = [];
    columns.forEach((week, w) => {
      const month = week[0].day.slice(0, 7);
      if (names.at(-1)?.month !== month) names.push({ month, w });
    });
    return { weeks: columns, months: names.filter((m, i) => i === names.length - 1 || names[i + 1].w - m.w > 2) };
  }, [calendar]);

  // On a narrow screen the newest weeks matter most.
  useEffect(() => {
    scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, [weeks]);

  const nice = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  return (
    <section className="glass heat">
      <div className="ch">
        <h2>
          {calendar.total.toLocaleString()} {calendar.total === 1 ? 'submission' : 'submissions'} in the past year
        </h2>
        <dl className="right">
          <div>
            <dt>Active days</dt>
            <dd>{calendar.active}</dd>
          </div>
          <div>
            <dt>Current streak</dt>
            <dd>{streak}</dd>
          </div>
          <div>
            <dt>Longest streak</dt>
            <dd>{calendar.longest}</dd>
          </div>
        </dl>
      </div>
      <div className="heatbox">
        <div className="heatscroll" ref={scroll} onPointerLeave={() => setHover(null)} onScroll={() => setHover(null)}>
          <svg viewBox={`0 0 ${53 * CELL} ${7 * CELL + 20}`} role="img" aria-label={`${calendar.active} active days in the past year, longest streak ${calendar.longest} days`}>
            {weeks.map((week, w) =>
              week.map(({ day, n }, d) => (
                <rect
                  key={day}
                  x={w * CELL + 1}
                  y={d * CELL + 1}
                  width={CELL - 3}
                  height={CELL - 3}
                  rx="2.5"
                  fill={`var(--heat${level(n)})`}
                  onPointerEnter={(event) => {
                    const box = event.currentTarget.getBoundingClientRect();
                    const outer = scroll.current.parentElement.getBoundingClientRect();
                    setHover({ day, n, x: Math.max(70, Math.min(outer.width - 70, box.left + box.width / 2 - outer.left)), y: box.top - outer.top });
                  }}
                />
              ))
            )}
            {months.map(({ month, w }) => (
              <text key={month} x={w * CELL + 1} y={7 * CELL + 15}>
                {new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' })}
              </text>
            ))}
          </svg>
        </div>
        {hover && (
          <div className="tip" style={{ left: hover.x, top: hover.y }}>
            <b>
              {hover.n} {hover.n === 1 ? 'submission' : 'submissions'}
            </b>
            {nice(hover.day)}
          </div>
        )}
      </div>
      <p className="scale">
        Less
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} style={{ background: `var(--heat${n})` }} />
        ))}
        More
      </p>
    </section>
  );
}
