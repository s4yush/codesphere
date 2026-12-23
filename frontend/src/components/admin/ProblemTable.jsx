import { useState } from 'react';
import { Icon } from '../Icons';
import { capitalize } from '../../utils/format';

export default function ProblemTable({ problems, onEdit, onDelete }) {
  const [text, setText] = useState('');
  if (problems.length === 0) return <p className="empty">No questions yet. Add the first one.</p>;
  const wanted = text.trim().toLowerCase();
  const shown = problems.filter((p) => p.title.toLowerCase().includes(wanted));

  return (
    <>
      <input className="field" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Search ${problems.length} questions`} aria-label="Search questions" />
      {shown.length === 0 && <p className="empty">No question has this in its title.</p>}
      <div className="tablewrap" hidden={shown.length === 0}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Title</th>
              <th className="opt">Area</th>
              <th className="opt">Difficulty</th>
              <th className="opt">Tests</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id}>
                <td className="tt">{p.title}</td>
                <td className="opt">{p.category}</td>
                <td className="opt">
                  <span className={`tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
                </td>
                <td className="opt">{p.testCount}</td>
                <td>{p.published ? 'Published' : 'Draft'}</td>
                <td className="ac">
                  <button type="button" className="icon-btn" aria-label={`Edit ${p.title}`} onClick={() => onEdit(p.id)}>
                    <Icon name="edit" />
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Delete ${p.title}`} onClick={() => onDelete(p)}>
                    <Icon name="trash" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
