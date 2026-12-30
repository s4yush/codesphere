import { useMeta } from '../hooks/useMeta';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useUI } from '../context/UIContext';
import CategoryManager from '../components/admin/CategoryManager';
import ProblemForm from '../components/admin/ProblemForm';
import ProblemTable from '../components/admin/ProblemTable';
import ImportPanel from '../components/admin/ImportPanel';
import ReportsPanel from '../components/admin/ReportsPanel';
import StatsPanel from '../components/admin/StatsPanel';
import TrafficPanel from '../components/admin/TrafficPanel';
import UsersPanel from '../components/admin/UsersPanel';
import Skeleton from '../components/Skeleton';
import VerifyPanel from '../components/admin/VerifyPanel';

export default function Admin() {
  useMeta('Admin');
  const { ask, toast } = useUI();
  const [tab, setTab] = useState('questions');
  const [categories, setCategories] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [problems, setProblems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const loadCategories = useCallback(() => api.categories().then(setCategories).catch((e) => setError(e.message)), []);
  const loadProblems = useCallback(() => api.admin.problems().then(setProblems).catch((e) => setError(e.message)), []);

  useEffect(() => {
    loadCategories();
    loadProblems();
    api.languages().then(setLanguages).catch(() => setLanguages([]));
  }, [loadCategories, loadProblems]);

  // The buttons that open the form can be far down the page.
  const openForm = (detail) => {
    setEditing({ detail });
    setTab('form');
    window.scrollTo(0, 0);
  };

  const startNew = () => openForm(null);

  const startEdit = async (id) => {
    setError('');
    try {
      openForm(await api.admin.problem(id));
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (problem) => {
    if (!(await ask({ title: `Delete ${problem.title}?`, text: 'Its test cases and all submissions to it are deleted too.', action: 'Delete', danger: true }))) return;
    setError('');
    try {
      await api.admin.deleteProblem(problem.id);
      toast('Question deleted');
      loadProblems();
      loadCategories();
    } catch (e) {
      setError(e.message);
    }
  };

  const saved = async (id) => {
    await Promise.all([loadProblems(), loadCategories()]);
    setEditing({ detail: await api.admin.problem(id), notice: 'The question is saved. You can check it below with your own solution.' });
  };

  const close = () => {
    setEditing(null);
    setTab('questions');
  };

  return (
    <div className="adminwrap">
      <div className="glass panel">
        <div className="th">
          <h1>Admin</h1>
          <div className="subtabs" role="tablist">
            <button type="button" className={tab === 'questions' ? 'on' : undefined} onClick={() => setTab('questions')}>
              Questions
            </button>
            <button type="button" className={tab === 'areas' ? 'on' : undefined} onClick={() => setTab('areas')}>
              Areas
            </button>
            <button type="button" className={tab === 'users' ? 'on' : undefined} onClick={() => setTab('users')}>
              Users
            </button>
            <button type="button" className={tab === 'reports' ? 'on' : undefined} onClick={() => setTab('reports')}>
              Reports
            </button>
            <button type="button" className={tab === 'import' ? 'on' : undefined} onClick={() => setTab('import')}>
              Import
            </button>
            <button type="button" className={tab === 'stats' ? 'on' : undefined} onClick={() => setTab('stats')}>
              Statistics
            </button>
            <button type="button" className={tab === 'traffic' ? 'on' : undefined} onClick={() => setTab('traffic')}>
              Traffic
            </button>
          </div>
          <button className="btn2 primary" type="button" onClick={startNew}>
            Add question
          </button>
        </div>
        {error && <p className="err">{error}</p>}
        {tab === 'questions' && (problems ? <ProblemTable problems={problems} onEdit={startEdit} onDelete={remove} /> : <Skeleton rows={6} tall label="Loading questions" />)}
      </div>

      {tab === 'users' && <UsersPanel />}
      {tab === 'reports' && <ReportsPanel />}
      {tab === 'import' && <ImportPanel onImported={() => { loadProblems(); loadCategories(); }} />}
      {tab === 'stats' && <StatsPanel />}
      {tab === 'traffic' && <TrafficPanel />}

      {tab === 'areas' && <CategoryManager categories={categories} onChanged={() => { loadCategories(); loadProblems(); }} />}

      {tab === 'form' && editing && (
        <>
          <ProblemForm key={editing.detail?.id ?? 'new'} categories={categories} detail={editing.detail} notice={editing.notice} onSaved={saved} onNew={startNew} onCancel={close} />
          {editing.detail && <VerifyPanel key={`v${editing.detail.id}`} problemId={editing.detail.id} languages={languages} />}
        </>
      )}
    </div>
  );
}
