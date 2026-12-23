import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import PublicShell from '../components/PublicShell';
import { useMeta } from '../hooks/useMeta';
import { capitalize, monthYear } from '../utils/format';

export default function PublicProfile() {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  useMeta(profile ? `${profile.username} on CodeSphere` : 'Profile', 'Solved problems and badges on CodeSphere.', { noindex: true });

  useEffect(() => {
    setProfile(null);
    setError('');
    api.profile(username).then(setProfile).catch((e) => setError(e.status === 404 ? 'This profile does not exist or is private.' : e.message));
  }, [username]);

  return (
    <PublicShell wide>
      <section className="glass panel">
        {error && (
          <>
            <h1>Profile not found</h1>
            <p className="note">{error}</p>
          </>
        )}
        {!profile && !error && <p className="empty">Loading...</p>}
        {profile && (
          <>
            <h1>{profile.username}</h1>
            <p className="note">Joined {monthYear(profile.joinedAt)}</p>
            <dl className="facts four">
              <div>
                <dt>Solved</dt>
                <dd>{profile.solved}</dd>
              </div>
              <div>
                <dt>Points</dt>
                <dd>{profile.points.toLocaleString()}</dd>
              </div>
              <div>
                <dt>Rank</dt>
                <dd>{profile.rank ? `#${profile.rank}` : 'Unranked'}</dd>
              </div>
              <div>
                <dt>Streak</dt>
                <dd>
                  {profile.streak} {profile.streak === 1 ? 'day' : 'days'}
                </dd>
              </div>
            </dl>
            <div className="split3">
              {['easy', 'medium', 'hard'].map((key) => (
                <span key={key} className={`tag t-${key[0]}`}>
                  {capitalize(key)}: {profile.byDifficulty[key]}
                </span>
              ))}
            </div>
            <h2>Badges</h2>
            {profile.badges.length === 0 ? (
              <p className="empty">No badges yet.</p>
            ) : (
              <ul className="badges">
                {profile.badges.map((b) => (
                  <li key={b.key} title={b.description}>
                    {b.name}
                  </li>
                ))}
              </ul>
            )}
            <h2>Recently solved</h2>
            {profile.recent.length === 0 ? (
              <p className="empty">Nothing solved yet.</p>
            ) : (
              <ul className="plist simple">
                {profile.recent.map((r) => (
                  <li key={r.slug}>
                    <Link to={`/problems/${r.slug}`}>{r.title}</Link>
                    <span className={`tag t-${r.difficulty[0]}`}>{capitalize(r.difficulty)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </PublicShell>
  );
}
