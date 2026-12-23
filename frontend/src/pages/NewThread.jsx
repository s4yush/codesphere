import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import ThreadForm from '../components/discuss/ThreadForm';
import { useMeta } from '../hooks/useMeta';

export default function NewThread() {
  useMeta('New discussion');
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const problem = params.get('problem') || '';
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (problem) api.problem(problem).then((p) => setTitle(p.title)).catch(() => null);
  }, [problem]);

  return (
    <section className="glass panel">
      <h1>New discussion</h1>
      {problem && <p className="note">About the problem {title || problem}.</p>}
      <ThreadForm
        initial={{ title: state?.title || '', body: state?.body || '', topic: state?.topic || (problem ? 'help' : 'general') }}
        label="Post"
        save={async (form) => {
          const thread = await api.createThread({ ...form, problem });
          navigate(`/discuss/${thread.id}`, { replace: true });
        }}
        onCancel={() => navigate(problem ? `/problems/${problem}` : '/discuss')}
      />
    </section>
  );
}
