import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import Skeleton from '../Skeleton';

export default function TrafficPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.admin.traffic().then(setData).catch((e) => setError(e.message));
  }, []);

  const total = data ? data.days.reduce((sum, d) => sum + d.views, 0) : 0;

  return (
    <section className="glass panel">
      <h2>Traffic, last 30 days</h2>
      <p className="note">Page views from visitors who accepted analytics. No cookies, IP addresses or user identifiers are stored.</p>
      {error && <p className="err">{error}</p>}
      {!data && !error && <Skeleton rows={5} tall />}
      {data && total === 0 && <p className="empty">No page views recorded yet.</p>}
      {data && total > 0 && (
        <div className="grid2">
          <div className="tablewrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Page</th>
                  <th>Views</th>
                </tr>
              </thead>
              <tbody>
                {data.paths.map((p) => (
                  <tr key={p.path}>
                    <td>{p.path}</td>
                    <td>{p.views.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tablewrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Views</th>
                </tr>
              </thead>
              <tbody>
                {[...data.days].reverse().map((d) => (
                  <tr key={d.day}>
                    <td>{d.day}</td>
                    <td>{d.views.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
