import { Link } from 'react-router-dom';
import { capitalize, clock } from '../../utils/format';

export default function MockProblems({ test }) {
  return (
    <div className="tablewrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Question</th>
            <th>Difficulty</th>
            <th>Result</th>
            <th className="opt">Tries</th>
            <th className="opt">Solved after</th>
          </tr>
        </thead>
        <tbody>
          {test.problems.map((p, i) => (
            <tr key={p.slug}>
              <td className="tt">
                {i + 1}. {p.available ? <Link to={`/problems/${p.slug}`}>{p.title}</Link> : p.title}
              </td>
              <td>
                <span className={`tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
              </td>
              <td>{p.solved ? <span className="vd ok">Solved</span> : p.tries > 0 ? <span className="vd bad">Not solved</span> : <span className="cat">Not tried</span>}</td>
              <td className="opt">{p.tries}</td>
              <td className="opt">{p.solvedAfter === null ? '' : clock(p.solvedAfter)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
