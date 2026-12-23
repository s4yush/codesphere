import { Link } from 'react-router-dom';
import { Icon } from '../Icons';

const ACTIONS = [
  ['code', 'Practice DSA', '/problems?category=dsa'],
  ['roadmap', 'Follow the Roadmap', '/roadmap'],
  ['clock', 'Take a Mock Test', '/mock'],
  ['crown', 'View Leaderboard', '/leaderboard']
];

export default function QuickActions() {
  return (
    <div className="glass">
      <div className="ch">
        <Icon name="bolt" />
        Quick Actions
      </div>
      <div className="qa">
        {ACTIONS.map(([icon, label, path]) => (
          <Link key={label} to={path}>
            <Icon name={icon} />
            {label}
            <span className="ar">
              <Icon name="arrow" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
