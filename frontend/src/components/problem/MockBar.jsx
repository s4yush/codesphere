import { Link } from 'react-router-dom';
import { useCountdown } from '../../hooks/useCountdown';
import { clock } from '../../utils/format';

export default function MockBar({ test, slug, over, onEnd }) {
  const left = useCountdown(test.secondsLeft, onEnd);
  return (
    <section className="glass mockbar" aria-label="Mock test">
      <b>Mock test</b>
      {over ? (
        <span className="err">Time is up. Answers you submit now no longer count.</span>
      ) : (
        <>
          <span className={`timer${left < 300 ? ' low' : ''}`} role="timer" aria-label="Time left">
            {clock(left)}
          </span>
          <span className="chips">
            {test.problems.map((p, i) => (
              <Link key={p.slug} className={`qn${p.slug === slug ? ' on' : ''}${p.solved ? ' done' : ''}`} to={`/problems/${p.slug}`} title={p.title} aria-label={`Question ${i + 1}: ${p.title}${p.solved ? ', solved' : ''}`}>
                {i + 1}
              </Link>
            ))}
          </span>
        </>
      )}
      <Link className="btn2 slim" to={over ? `/mock/${test.id}` : '/mock'}>
        {over ? 'See your result' : 'Back to the test'}
      </Link>
    </section>
  );
}
