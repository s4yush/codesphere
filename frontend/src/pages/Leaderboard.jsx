import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import Avatar from '../components/Avatar';
import ErrorNote from '../components/ErrorNote';
import Flag from '../components/Flag';
import { Medal } from '../components/Graphics';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useLoad } from '../hooks/useLoad';
import { useMeta } from '../hooks/useMeta';
import { countryName } from '../utils/countries';

const PERIODS = [
  ['week', 'Past 7 days'],
  ['month', 'Past 30 days'],
  ['', 'All time']
];

export default function Leaderboard() {
  useMeta('Leaderboard', 'Who solved the most problems on CodeSphere this week, this month and overall.');
  const { user } = useAuth();
  const [period, setPeriod] = useState('');
  const [country, setCountry] = useState('');
  const { data: rows, error, retry } = useLoad(() => api.leaderboard({ period, country }), [period, country]);

  return (
    <section className="glass panel">
      <div className="th">
        <h1>Leaderboard</h1>
        <div className="subtabs" role="group" aria-label="Period">
          {PERIODS.map(([key, name]) => (
            <button key={key} type="button" className={period === key ? 'on' : undefined} aria-pressed={period === key} onClick={() => setPeriod(key)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      {user?.country && (
        <div className="chips" role="group" aria-label="Country">
          <button type="button" className={country ? 'sm' : 'sm on'} aria-pressed={!country} onClick={() => setCountry('')}>
            Worldwide
          </button>
          <button type="button" className={country ? 'sm on' : 'sm'} aria-pressed={Boolean(country)} onClick={() => setCountry(user.country)}>
            <Flag code={user.country} plain /> {countryName(user.country)}
          </button>
        </div>
      )}
      <p className="note">An easy problem gives 10 points, a medium one 20 and a hard one 30. Each problem counts once, on the day you first solve it.</p>
      <ErrorNote message={error} onRetry={retry} />
      {!rows && !error && <Skeleton rows={6} tall label="Loading the leaderboard" />}
      {rows?.length === 0 && <p className="empty">{period ? 'Nobody solved a new problem in this time.' : country ? 'Nobody from your country is ranked yet.' : 'Nobody is ranked yet.'}</p>}
      {rows?.length > 0 && (
        <div className="tablewrap">
          <table className="tbl ranks">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Name</th>
                <th className="num">Solved</th>
                <th className="num">Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.username} className={row.username === user?.username ? 'mine' : undefined}>
                  <td>{row.rank <= 3 ? <Medal rank={row.rank} /> : <span className="num rankno">{row.rank}</span>}</td>
                  <td className="tt">
                    <Link className="person" to={`/u/${row.username}`}>
                      <Avatar name={row.username} photo={row.avatar} />
                      {row.username}
                      <Flag code={row.country} />
                      {row.username === user?.username && <span className="tagchip">You</span>}
                    </Link>
                  </td>
                  <td className="num">{row.solved}</td>
                  <td className="num">{row.points.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
