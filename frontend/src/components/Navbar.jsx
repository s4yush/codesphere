import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { Logo } from './Graphics';
import { Icon } from './Icons';
import ThemeButton from './ThemeButton';
import UserMenu from './UserMenu';

function Streak() {
  const { pathname } = useLocation();
  const [streak, setStreak] = useState(null);
  useEffect(() => {
    api.streak().then(setStreak).catch(() => null);
  }, [pathname]);
  if (!streak) return null;
  const text = streak.days === 0 ? 'No streak yet. Submit an answer to start one.' : `${streak.days} day streak. ${streak.today ? 'Today is done.' : 'Submit an answer today to keep it.'}`;
  return (
    <Link className={`streak${streak.today ? ' lit' : ''}`} to="/dashboard" title={text} aria-label={text}>
      <Icon name="flame" />
      {streak.days}
    </Link>
  );
}

export default function Navbar() {
  const { user } = useAuth();
  const { openPalette } = useUI();
  return (
    <header className="top">
      <Link className="brand" to="/" aria-label="CodeSphere home">
        <Logo />
      </Link>
      <button type="button" className="find" onClick={openPalette} aria-label="Search">
        <Icon name="search" />
        <span>Search or jump to</span>
        <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <span className="grow" />
      {user && <Streak />}
      <ThemeButton />
      <UserMenu />
    </header>
  );
}
