import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import { Icon } from './Icons';
import Popover from './Popover';
import { ADMIN, SETTINGS } from './nav';

export default function UserMenu() {
  const { user, loading, logout } = useAuth();
  if (loading) return null;
  if (!user) {
    return (
      <>
        <Link className="btn2 slim" to="/login">
          Log in
        </Link>
        <Link className="btn2 slim primary" to="/register">
          Sign up
        </Link>
      </>
    );
  }
  const links = [
    ['user', 'My profile', `/u/${user.username}`],
    ['analytics', 'Submissions', '/submissions'],
    ['star', 'Saved problems', '/problems?bookmarked=1'],
    ['leaderboard', 'Leaderboard', '/leaderboard'],
    SETTINGS,
    ...(user.role === 'admin' ? [ADMIN] : [])
  ];
  return (
    <Popover label="Your account" className="avbtn" button={<Avatar name={user.username} photo={user.avatar} />}>
      {(close) => (
        <>
          <div className="popwho">
            <Avatar name={user.username} photo={user.avatar} />
            <div>
              <b>{user.username}</b>
              <small>{user.role === 'admin' ? 'Administrator' : 'Member'}</small>
            </div>
          </div>
          <hr />
          {links.map(([icon, name, path]) => (
            <Link key={path} className="item" to={path} onClick={close}>
              <Icon name={icon} />
              {name}
            </Link>
          ))}
          <hr />
          <button type="button" className="item" onClick={() => logout()}>
            <Icon name="logout" />
            Log out
          </button>
        </>
      )}
    </Popover>
  );
}
