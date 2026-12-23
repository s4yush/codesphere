import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useUI } from '../../context/UIContext';
import { useCountdown } from '../../hooks/useCountdown';
import { capitalize, clock } from '../../utils/format';
import MockProblems from './MockProblems';

export default function RunningTest({ test, onEnd }) {
  const navigate = useNavigate();
  const { ask } = useUI();
  const [error, setError] = useState('');
  const left = useCountdown(test.secondsLeft, onEnd);
  const next = test.problems.find((p) => !p.solved && p.available);

  const finish = async () => {
    const open = test.total - test.solved;
    if (open > 0 && !(await ask({ title: 'Finish the test now?', text: `${open} ${open === 1 ? 'question is' : 'questions are'} not solved yet.`, action: 'Finish test' }))) return;
    setError('');
    try {
      await api.finishMockTest(test.id);
      navigate(`/mock/${test.id}`);
      onEnd();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <section className="glass panel">
      <div className="th">
        <h1>Mock test</h1>
        <span className={`timer${left < 300 ? ' low' : ''}`} role="timer" aria-label="Time left">
          {clock(left)}
        </span>
      </div>
      <p className="note">
        {capitalize(test.level)} level, {test.minutes} minutes. Open a question, write your code and press Submit. Only submitted answers count.
      </p>
      <MockProblems test={test} />
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        {next && (
          <Link className="btn2 primary" to={`/problems/${next.slug}`}>
            {test.solved === 0 ? 'Open the first question' : 'Next question'}
          </Link>
        )}
        <button className={next ? 'btn2' : 'btn2 primary'} type="button" onClick={finish}>
          Finish test
        </button>
      </div>
    </section>
  );
}
