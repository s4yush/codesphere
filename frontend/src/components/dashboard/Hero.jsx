import { Link } from 'react-router-dom';
import { Icon } from '../Icons';
import Sphere from '../Sphere';

// A problem that was started comes before a new one.
const nextOf = (problems) => {
  const started = problems.find((p) => p.attempted && !p.solved);
  if (started) return ['Finish', started];
  const fresh = problems.find((p) => !p.attempted);
  return fresh ? [problems.some((p) => p.solved) ? 'Next' : 'Start with', fresh] : null;
};

export default function Hero({ username, stats, streak, problems }) {
  const next = problems && nextOf(problems);
  const facts = [
    ['Solved', stats.solved.toLocaleString()],
    ['Accuracy', `${stats.accuracy}%`],
    ['Rank', stats.rank ? `#${stats.rank}` : 'None yet'],
    ['Streak', `${streak} ${streak === 1 ? 'day' : 'days'}`]
  ];
  return (
    <section className="glass hero">
      <div className="txt">
        <h1>
          {stats.solved === 0 && streak === 0 ? 'Welcome' : 'Welcome back'}, {username}
        </h1>
        <p>Every light on the globe is a problem. Solve one and it turns green.</p>
        <div className="actions">
          {next ? (
            <Link className="btn2 primary" to={`/problems/${next[1].slug}`}>
              <span>
                {next[0]}: {next[1].title}
              </span>
              <Icon name="arrow" />
            </Link>
          ) : (
            <Link className="btn2 primary" to="/problems">
              Browse problems <Icon name="arrow" />
            </Link>
          )}
          <Link className="btn2" to="/mock">
            Take a mock test
          </Link>
        </div>
        <dl className="kpis">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Sphere problems={problems || undefined} label={`Globe with ${stats.totalProblems} problems, ${stats.solved} of them solved`} />
    </section>
  );
}
