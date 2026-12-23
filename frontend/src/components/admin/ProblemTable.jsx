import { Icon } from '../Icons';
import { capitalize } from '../../utils/format';

export default function ProblemTable({ problems, onEdit, onDelete }) {
  if (problems.length === 0) return <p className="empty">No questions yet. Add the first one.</p>;
  return (
    <div className="tablewrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Title</th>
            <th>Area</th>
            <th>Difficulty</th>
            <th>Tests</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {problems.map((p) => (
            <tr key={p.id}>
              <td className="tt">{p.title}</td>
              <td>{p.category}</td>
              <td>
                <span className={`tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
              </td>
              <td>{p.testCount}</td>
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
  );
}
