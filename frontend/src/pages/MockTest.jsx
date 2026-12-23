import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import MockProblems from '../components/mock/MockProblems';
import RunningTest from '../components/mock/RunningTest';
import Progress from '../components/Progress';
import Skeleton from '../components/Skeleton';
import { useMeta } from '../hooks/useMeta';
import { capitalize, clock } from '../utils/format';

export default function MockTest() {
  useMeta('Mock test');
  const { id } = useParams();
  const [test, setTest] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api.mockTest(id).then(setTest).catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  if (test?.running) return <RunningTest test={test} onEnd={load} />;

  return (
    <section className="glass panel">
      <Link className="back" to="/mock">
        All mock tests
      </Link>
      <h1>{test ? `You solved ${test.solved} of ${test.total}` : 'Mock test'}</h1>
      {error && (
        <div className="actions">
          <p className="err" role="alert">
            {error}
          </p>
          <button className="btn2 slim" type="button" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {!test && !error && <Skeleton rows={5} tall label="Loading" />}
      {test && (
        <>
          <Progress done={test.solved} total={test.total} label="Solved questions" />
          <p className="note">
            {capitalize(test.level)} level. You used {clock(test.secondsUsed)} of {test.minutes} minutes.
          </p>
          <MockProblems test={test} />
          <p className="note">Hints, editorials and discussions of these questions are open again.</p>
          <div>
            <Link className="btn2 primary" to="/mock">
              Start another test
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
