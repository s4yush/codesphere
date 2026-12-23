import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { capitalize } from '../../utils/format';
import { Icon } from '../Icons';
import Skeleton from '../Skeleton';

export default function ProblemDrawer({ slug, onClose }) {
  const box = useRef(null);
  const [problems, setProblems] = useState(null);
  const [term, setTerm] = useState('');

  useEffect(() => {
    box.current.showModal();
    api.problems().then(setProblems).catch(() => setProblems([]));
  }, []);
  useEffect(() => {
    box.current.querySelector('.on')?.scrollIntoView({ block: 'center' });
  }, [problems]);

  const shown = (problems || []).filter((p) => p.title.toLowerCase().includes(term.trim().toLowerCase()));
  return (
    <dialog ref={box} className="drawer" aria-label="Problem list" onClose={onClose} onClick={(event) => event.target === box.current && onClose()}>
      <div className="drawerin">
        <div className="th">
          <h2>Problems</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <input className="field" type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by title" aria-label="Search problems" />
        {!problems && <Skeleton rows={8} label="Loading problems" />}
        {problems && shown.length === 0 && <p className="empty">Nothing found.</p>}
        <ul>
          {shown.map((p) => (
            <li key={p.slug}>
              <Link to={`/problems/${p.slug}`} className={p.slug === slug ? 'on' : undefined} onClick={onClose}>
                <span className={`st${p.solved ? ' done' : p.attempted ? ' tried' : ''}`}>{p.solved && <Icon name="tick" />}</span>
                <span>{p.title}</span>
                <span className={`tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
