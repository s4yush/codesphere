import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { capitalize } from '../utils/format';
import { Icon } from './Icons';

export default function DailyCard({ problems }) {
  const [daily, setDaily] = useState(null);
  useEffect(() => {
    api.daily().then(setDaily).catch(() => setDaily(null));
  }, []);
  if (!daily) return null;
  const solved = problems?.some((p) => p.slug === daily.slug && p.solved);
  return (
    <Link className="glass quick daily" to={`/problems/${daily.slug}`}>
      <span className="qi">
        <Icon name="cal" />
      </span>
      <span>
        <small>Problem of the day</small>
        <b>{daily.title}</b>
      </span>
      {solved ? <span className="vd ok">Solved</span> : <span className={`tag t-${daily.difficulty[0]}`}>{capitalize(daily.difficulty)}</span>}
    </Link>
  );
}

export function QuickLink({ icon, title, text, to }) {
  return (
    <Link className="glass quick" to={to}>
      <span className="qi">
        <Icon name={icon} />
      </span>
      <span>
        <small>{text}</small>
        <b>{title}</b>
      </span>
    </Link>
  );
}
