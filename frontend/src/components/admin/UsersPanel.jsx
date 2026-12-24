import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client';
import Avatar from '../Avatar';
import Skeleton from '../Skeleton';
import { useAuth } from '../../context/AuthContext';
import { monthYear } from '../../utils/format';

export default function UsersPanel() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.admin.users(q.trim()).then(setUsers).catch((e) => setError(e.message));
  }, [q]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const update = async (target, patch) => {
    setError('');
    try {
      await api.admin.updateUser(target.id, patch);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <section className="glass panel">
      <h2>Users</h2>
      <input className="field" placeholder="Search by username or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
      {error && <p className="err">{error}</p>}
      {!users && !error && <Skeleton rows={5} tall />}
      {users && users.length === 0 && <p className="empty">No users found.</p>}
      {users && users.length > 0 && (
        <div className="tablewrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>User</th>
                <th className="opt">Role</th>
                <th className="opt">Solved</th>
                <th className="opt mid">Joined</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="tt">
                    <div className="person">
                      <Avatar name={u.username} photo={u.avatar} />
                      <div>
                        {u.username}
                        <small>
                          {u.email}
                          {!u.verified && ' (unverified)'}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td className="opt">{u.role}</td>
                  <td className="opt">{u.solved}</td>
                  <td className="opt mid">{monthYear(u.createdAt)}</td>
                  <td>{u.blocked ? 'Blocked' : 'Active'}</td>
                  <td className="ac">
                    {u.id !== me.id && (
                      <>
                        {u.avatar && (
                          <>
                            <button type="button" className="btn2 slim" onClick={() => update(u, { removePhoto: true })}>
                              Remove photo
                            </button>{' '}
                          </>
                        )}
                        <button type="button" className="btn2 slim" onClick={() => update(u, { blocked: !u.blocked })}>
                          {u.blocked ? 'Unblock' : 'Block'}
                        </button>{' '}
                        <button type="button" className="btn2 slim" onClick={() => update(u, { role: u.role === 'admin' ? 'user' : 'admin' })}>
                          {u.role === 'admin' ? 'Make user' : 'Make admin'}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
