import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import Skeleton from '../Skeleton';

export default function StatsPanel() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin.stats().then(setRows).catch((e) => setError(e.message));
  }, []);

  return (
    <section className="glass panel">
      <h2>Question report</h2>
      <p className="note">Sorted by submissions. A very low acceptance rate on a question with many submissions can mean the question or its test cases are wrong.</p>
      {error && <p className="err">{error}</p>}
      {!rows && !error && <Skeleton rows={5} tall />}
      {rows && rows.length === 0 && <p className="empty">No questions yet.</p>}
      {rows && rows.length > 0 && (
        <div className="tablewrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Question</th>
                <th>Submissions</th>
                <th className="opt">Accepted</th>
                <th>Acceptance</th>
                <th className="opt">Solvers</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="tt">{r.title}</td>
                  <td>{r.submissions}</td>
                  <td className="opt">{r.accepted}</td>
                  <td>{r.submissions ? `${Math.round((r.accepted / r.submissions) * 100)}%` : '-'}</td>
                  <td className="opt">{r.solvers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
