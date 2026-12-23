import { useMeta } from '../hooks/useMeta';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { RankBadge } from '../components/dashboard/LeaderboardCard';

export default function Leaderboard() {
  useMeta('Leaderboard');
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setError('');
    api.leaderboard().then(setRows).catch((e) => setError(e.message));
  }, [attempt]);

  return (
    <section className="glass panel">
      <h1>Leaderboard</h1>
      <p className="note">Points: 10 for each easy, 20 for each medium and 30 for each hard problem solved.</p>
      {error && (
        <div className="actions">
          <p className="err" role="alert">
            {error}
          </p>
          {!rows && (
            <button className="btn2 slim" type="button" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          )}
        </div>
      )}
      {!rows && !error && <p className="empty">Loading...</p>}
      {rows && rows.length === 0 && <p className="empty">No one is ranked yet.</p>}
      {rows && rows.length > 0 && (
        <div className="tablewrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Rank</th>
                <th>User</th>
                <th>Solved</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.username} className={row.username === user?.username ? 'mine' : undefined}>
                  <td>
                    <RankBadge rank={row.rank} />
                  </td>
                  <td className="tt">
                    <Link to={`/u/${row.username}`}>{row.username}</Link>
                  </td>
                  <td>{row.solved}</td>
                  <td>{row.points.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
