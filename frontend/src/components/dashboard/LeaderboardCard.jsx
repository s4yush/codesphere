import { Link } from 'react-router-dom';
import Avatar from '../Avatar';
import Flag from '../Flag';
import { Icon } from '../Icons';

export default function LeaderboardCard({ leaders, me, ranked }) {
  const rows = me && !leaders.some((row) => row.username === me.username) ? [...leaders, me] : leaders;
  return (
    <section className="glass">
      <div className="ch">
        <h2>Leaderboard</h2>
        <Link to="/leaderboard">
          All ranks <Icon name="arrow" />
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="empty pad">Nobody is ranked yet. Solve a problem to be the first.</p>
      ) : (
        <ul className="lines">
          {rows.map((row) => (
            <li key={row.username} className={row.username === me?.username ? 'mine' : undefined}>
              <span className="num rankno">{row.rank}</span>
              <Avatar name={row.username} photo={row.avatar} size="sm" />
              <Link to={`/u/${row.username}`}>{row.username}</Link>
              <Flag code={row.country} />
              <span className="num">{row.points.toLocaleString()} pts</span>
            </li>
          ))}
        </ul>
      )}
      <p className="note small pad">{me ? `You are number ${me.rank} of ${ranked}.` : rows.length > 0 && 'Solve a problem to join.'}</p>
    </section>
  );
}
