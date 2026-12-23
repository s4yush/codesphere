import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Graphics';
import { Icon } from './Icons';
import { ADMIN, DOCK, SETTINGS, SIDE } from './nav';

function Item({ item: [icon, label, path] }) {
  return (
    <NavLink to={path} title={label} className={({ isActive }) => (isActive ? 'on' : undefined)}>
      <Icon name={icon} />
      <span className="nl">{label}</span>
    </NavLink>
  );
}

export default function Sidebar({ mini, onFold }) {
  const { user } = useAuth();
  return (
    <aside className="side">
      <Link className="brand" to="/" aria-label="CodeSphere home">
        <Logo />
        <span>CodeSphere</span>
      </Link>
      <nav aria-label="Main">
        {SIDE.map((item) => (
          <Item key={item[2]} item={item} />
        ))}
      </nav>
      <div className="low">
        <nav aria-label="Account">
          {user?.role === 'admin' && <Item item={ADMIN} />}
          {user && <Item item={SETTINGS} />}
        </nav>
        <button type="button" className="fold" onClick={onFold} aria-label={mini ? 'Widen the menu' : 'Narrow the menu'} title={mini ? 'Widen the menu' : 'Narrow the menu'}>
          <Icon name="fold" />
          <span className="nl">Narrow the menu</span>
        </button>
      </div>
    </aside>
  );
}

// The same sections as a row at the bottom of a phone.
export function Dock() {
  return (
    <nav className="dock" aria-label="Main">
      {DOCK.map(([icon, label, path]) => (
        <NavLink key={path} to={path} className={({ isActive }) => (isActive ? 'on' : undefined)}>
          <Icon name={icon} />
          {label === 'Dashboard' ? 'Home' : label}
        </NavLink>
      ))}
    </nav>
  );
}
