import { APP } from '#native';
import { Link } from 'react-router-dom';
import Footer from './Footer';
import { Logo } from './Graphics';
import SvgDefs from './SvgDefs';
import ThemeButton from './ThemeButton';
import UserMenu from './UserMenu';

export default function PublicShell({ children, wide = false }) {
  return (
    <div className="pub">
      <SvgDefs />
      <header className="pubhead">
        <div>
          <Link className="brand" to="/" aria-label="CodeSphere home">
            <Logo />
            CodeSphere
          </Link>
          <nav aria-label="Main">
            <Link to="/problems">Problems</Link>
            <Link to="/leaderboard">Leaderboard</Link>
            {!APP && <Link to="/app">Get the app</Link>}
          </nav>
          <span className="grow" />
          <ThemeButton />
          <UserMenu />
        </div>
      </header>
      <div className={wide ? 'pubbody wide' : 'pubbody'}>{children}</div>
      <Footer />
    </div>
  );
}
