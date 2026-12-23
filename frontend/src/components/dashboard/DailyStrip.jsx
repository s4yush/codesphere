import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { capitalize } from '../../utils/format';

export default function DailyStrip() {
  const [daily, setDaily] = useState(null);

  useEffect(() => {
    api.daily().then(setDaily).catch(() => setDaily(null));
  }, []);

  if (!daily) return null;
  return (
    <section className="glass daily">
      <div>
        <small>Problem of the day</small>
        <b>{daily.title}</b>
      </div>
      <span className="cat">{daily.category}</span>
      <span className={`tag t-${daily.difficulty[0]}`}>{capitalize(daily.difficulty)}</span>
      <Link className="btn2 primary" to={`/problems/${daily.slug}`}>
        Solve
      </Link>
    </section>
  );
}
