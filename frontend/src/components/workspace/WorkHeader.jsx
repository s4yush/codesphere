import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useUI } from '../../context/UIContext';
import { Logo } from '../Graphics';
import { Icon } from '../Icons';
import ThemeButton from '../ThemeButton';
import UserMenu from '../UserMenu';
import ProblemDrawer from './ProblemDrawer';
import Stopwatch from './Stopwatch';

export default function WorkHeader({ problem, inTest, busy, canRun, onRun, onSubmit, guest }) {
  const navigate = useNavigate();
  const { toast } = useUI();
  const [list, setList] = useState(false);

  const random = async () => {
    try {
      const others = (await api.problems()).filter((p) => p.slug !== problem.slug);
      const open = others.filter((p) => !p.solved);
      const from = open.length > 0 ? open : others;
      if (from.length > 0) navigate(`/problems/${from[Math.floor(Math.random() * from.length)].slug}`);
    } catch (e) {
      toast(e.message, 'bad');
    }
  };
  const step = (slug, name, icon) =>
    slug ? (
      <Link className="icon-btn" to={`/problems/${slug}`} aria-label={name} title={name}>
        <Icon name={icon} />
      </Link>
    ) : (
      <button type="button" className="icon-btn" aria-label={name} disabled>
        <Icon name={icon} />
      </button>
    );

  return (
    <header className="wtop">
      <div className="wleft">
        <Link className="brand" to="/" aria-label="CodeSphere home">
          <Logo />
        </Link>
        {inTest ? (
          <b>Mock test</b>
        ) : (
          <>
            <button type="button" className="btn2 slim ghost" onClick={() => setList(true)} aria-label="Problem list">
              <Icon name="menu" />
              <span className="wide">Problem list</span>
            </button>
            <span className="steps">
              {step(problem.prev, 'Previous problem', 'prev')}
              {step(problem.next, 'Next problem', 'next')}
              <button type="button" className="icon-btn" aria-label="Random problem" title="Random problem" onClick={random}>
                <Icon name="shuffle" />
              </button>
            </span>
          </>
        )}
      </div>
      <div className="wmid">
        {guest ? (
          <Link className="btn2 slim primary" to="/login" state={{ from: `/problems/${problem.slug}` }}>
            Log in to run your code
          </Link>
        ) : (
          <>
            <button className="btn2 slim" type="button" onClick={onRun} disabled={!canRun} title="Ctrl or Cmd + '">
              <Icon name="run" />
              {busy === 'run' ? 'Running' : 'Run'}
            </button>
            <button className="btn2 slim primary" type="button" onClick={onSubmit} disabled={!canRun} title="Ctrl or Cmd + Enter">
              {busy === 'submit' ? 'Checking' : 'Submit'}
            </button>
          </>
        )}
      </div>
      <div className="wright">
        {!inTest && !guest && <Stopwatch />}
        <ThemeButton />
        {!guest && <UserMenu />}
      </div>
      {list && <ProblemDrawer slug={problem.slug} onClose={() => setList(false)} />}
    </header>
  );
}
