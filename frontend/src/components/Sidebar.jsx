import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icons';
import { Gem, Logo } from './Graphics';

const NAV = [
  ['home', 'Home', '/dashboard'],
  ['problems', 'Problems', '/problems'],
  ['contests', 'Contests', '/contests'],
  ['analytics', 'Analytics', '/analytics'],
  ['leaderboard', 'Leaderboard', '/leaderboard'],
  ['discuss', 'Discuss', '/discuss'],
  ['roadmap', 'Roadmap', '/roadmap'],
  ['settings', 'Settings', '/settings']
];

export default function Sidebar() {
  const { user } = useAuth();
  const items = user?.role === 'admin' ? [...NAV, ['admin', 'Admin', '/admin']] : NAV;

  return (
    <aside>
      <Link className="brand" to="/" aria-label="CodeSphere home">
        <Logo />
        <div className="bt">
          <b>CodeSphere</b>
          <small>Practice &bull; Learn &bull; Grow</small>
        </div>
      </Link>
      <nav aria-label="Main">
        {items.map(([icon, label, path]) => (
          <NavLink key={path} to={path} title={label} className={({ isActive }) => (isActive ? 'on' : undefined)}>
            <Icon name={icon} />
            <span className="nl">{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="promo">
        <Gem />
        <h4>
          Level Up Your
          <br />
          Coding Skills
        </h4>
        <p>One Problem at a Time</p>
        <Link className="btn" to="/problems">
          Start Practicing <Icon name="arrow" />
        </Link>
      </div>
      <div className="legal">
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/terms">Terms</Link>
      </div>
      <div className="me">
        <div className="av">
          {user?.username.slice(0, 2).toUpperCase()}
          <i />
        </div>
        <div className="mt">
          <b>{user?.username}</b>
          <small>{user?.role === 'admin' ? 'Administrator' : 'Member'}</small>
        </div>
      </div>
    </aside>
  );
}
