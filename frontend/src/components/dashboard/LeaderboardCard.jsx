import { Link } from 'react-router-dom';
import { Icon } from '../Icons';
import { FlameIcon, Medal, Rocket } from '../Graphics';

export function RankBadge({ rank }) {
  if (rank <= 3) return <Medal rank={rank} />;
  return <span className="rk r2">{rank}</span>;
}

function Row({ row, mine }) {
  return (
    <div className={`lb${mine ? ' me2' : ''}`}>
      <RankBadge rank={row.rank} />
      <span className="av">{row.username.slice(0, 2).toUpperCase()}</span>
      <span>{row.username}</span>
      <span className="pt">
        <FlameIcon />
        {row.points.toLocaleString()}
      </span>
    </div>
  );
}

function standing(me, ranked) {
  if (!me) return 'Solve a problem to join the leaderboard';
  if (ranked >= 10) return `You are in the top ${Math.max(1, Math.ceil((me.rank * 100) / ranked))}%`;
  return `You are ranked #${me.rank} of ${ranked}`;
}

export default function LeaderboardCard({ leaders, me, ranked }) {
  const showMe = me && !leaders.some((row) => row.username === me.username);
  return (
    <div className="glass">
      <div className="ch">
        <Icon name="crown" />
        Global Leaderboard
        <Link to="/leaderboard">
          See all <Icon name="arrow" />
        </Link>
      </div>
      <div className="list" style={{ paddingBottom: 0 }}>
        {leaders.length === 0 && <p className="empty">No ranked users yet.</p>}
        {leaders.map((row) => (
          <Row key={row.username} row={row} mine={me?.username === row.username} />
        ))}
        {showMe && <Row row={me} mine />}
      </div>
      <div className="top1">
        <Rocket className="rk" />
        <div>
          <b>{standing(me, ranked)}</b>
          <small>Keep going, champion!</small>
        </div>
        <svg className="sp2" viewBox="0 0 160 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 52C30 50 50 44 70 38S110 30 130 18 150 8 160 4V60H0Z" fill="url(#gArea)" />
          <path d="M0 52C30 50 50 44 70 38S110 30 130 18 150 8 160 4" fill="none" stroke="#9a7cff" strokeWidth="2" style={{ filter: 'drop-shadow(0 0 4px #9a7cff)' }} />
        </svg>
      </div>
    </div>
  );
}
