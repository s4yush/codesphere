import { APP, share } from '#native';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SITE, api } from '../api/client';
import Avatar from '../components/Avatar';
import ErrorNote from '../components/ErrorNote';
import Flag from '../components/Flag';
import Moderation from '../components/Moderation';
import Heatmap from '../components/Heatmap';
import { Icon } from '../components/Icons';
import PublicShell from '../components/PublicShell';
import Skeleton from '../components/Skeleton';
import SolvedRing from '../components/SolvedRing';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { useLoad } from '../hooks/useLoad';
import { useMeta } from '../hooks/useMeta';
import { countryName } from '../utils/countries';
import { capitalize, languageName, monthYear, timeAgo } from '../utils/format';

const FEW = 8;

function Counts({ title, items, empty }) {
  const [all, setAll] = useState(false);
  return (
    <section>
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className="empty">{empty}</p>
      ) : (
        <ul className="counts">
          {items.slice(0, all ? undefined : FEW).map((item) => (
            <li key={item.name}>
              <span className="tagchip">{item.name}</span>
              <span className="note small">
                {item.count} {item.count === 1 ? 'problem' : 'problems'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {items.length > FEW && !all && (
        <button type="button" className="linkbtn" onClick={() => setAll(true)}>
          Show all {items.length}
        </button>
      )}
    </section>
  );
}

function Person({ profile, mine }) {
  const { toast } = useUI();
  const { user } = useAuth();
  const send = () =>
    share({ title: `${profile.username} on CodeSphere`, url: `${SITE}/u/${profile.username}` })
      .then((done) => done && toast(done))
      .catch(() => toast('Your browser did not allow copying.', 'bad'));
  return (
    <section className="glass panel who2">
      <Avatar name={profile.username} photo={profile.avatar} size="lg" />
      <div>
        <h1>{profile.fullName || profile.username}</h1>
        {profile.fullName && <p className="note">@{profile.username}</p>}
        <p className="note">{profile.rank ? `Rank ${profile.rank.toLocaleString()}` : 'Not ranked yet'}</p>
      </div>
      {profile.bio && <p className="bio">{profile.bio}</p>}
      <div className="actions">
        {mine && (
          <Link className="btn2 slim" to="/settings">
            Edit profile
          </Link>
        )}
        <button type="button" className="btn2 slim" onClick={send}>
          <Icon name="share" /> {APP ? 'Share' : 'Copy link'}
        </button>
        {user && !mine && <Moderation what="this profile" target={{ username: profile.username }} author={profile.username} buttons />}
      </div>
      <ul className="about">
        {(profile.country || mine) && (
          <li>
            {profile.country ? (
              <>
                <Flag code={profile.country} plain /> {countryName(profile.country)}
              </>
            ) : (
              <>
                <Icon name="plus" />
                <Link to="/settings">Add your country</Link>
              </>
            )}
          </li>
        )}
        {profile.work && (
          <li>
            <Icon name="work" /> {profile.work}
          </li>
        )}
        {profile.location && (
          <li>
            <Icon name="pin" /> {profile.location}
          </li>
        )}
        {profile.website && (
          <li>
            <Icon name="link" />
            <a href={profile.website} target="_blank" rel="nofollow ugc noopener noreferrer">
              {profile.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
            </a>
          </li>
        )}
        {profile.github && (
          <li>
            <Icon name="code" />
            <a href={`https://github.com/${profile.github}`} target="_blank" rel="nofollow ugc noopener noreferrer">
              github.com/{profile.github}
            </a>
          </li>
        )}
        {profile.linkedin && (
          <li>
            <Icon name="people" />
            <a href={`https://www.linkedin.com/in/${encodeURIComponent(profile.linkedin)}`} target="_blank" rel="nofollow ugc noopener noreferrer">
              linkedin.com/in/{profile.linkedin}
            </a>
          </li>
        )}
        <li>
          <Icon name="cal" /> Joined {monthYear(profile.joinedAt)}
        </li>
      </ul>
    </section>
  );
}

export default function PublicProfile() {
  const { username } = useParams();
  const { user } = useAuth();
  const { data: profile, error, retry } = useLoad(() => api.profile(username), [username]);
  useMeta(profile ? `${profile.username} on CodeSphere` : 'Profile', 'Solved problems and badges on CodeSphere.', { noindex: true });
  const mine = user && user.username.toLowerCase() === username.toLowerCase();

  return (
    <PublicShell wide>
      {!profile && !error && <Skeleton rows={7} tall label="Loading the profile" />}
      {error && !profile && (
        <section className="glass panel">
          <h1>{error === 'profile not found' ? 'Profile not found' : 'The profile could not be loaded'}</h1>
          {error !== 'profile not found' ? (
            <ErrorNote message={error} onRetry={retry} />
          ) : mine ? (
            <>
              <p className="note">Your profile is private. Turn on the public profile in Settings to see and share it.</p>
              <div>
                <Link className="btn2 primary" to="/settings">
                  Open settings
                </Link>
              </div>
            </>
          ) : (
            <p className="note">This profile does not exist or is private.</p>
          )}
        </section>
      )}
      {profile && (
        <div className="profile">
          <aside className="stack">
            <Person profile={profile} mine={mine} />
            <section className="glass panel who2 known">
              <Counts title="Languages" items={profile.languages.map((l) => ({ ...l, name: languageName(l.name) }))} empty="Nothing solved yet." />
              <Counts title="Topics" items={profile.topics} empty="Nothing solved yet." />
            </section>
          </aside>
          <div className="stack">
            <div className="cols2 even">
              <section className="glass">
                <div className="ch">
                  <h2>Solved problems</h2>
                  <span className="right">{profile.points.toLocaleString()} points</span>
                </div>
                <SolvedRing solved={{ ...profile.byDifficulty, total: profile.solved }} available={profile.available} />
              </section>
              <section className="glass">
                <div className="ch">
                  <h2>Badges</h2>
                </div>
                {profile.badges.length === 0 ? (
                  <p className="empty pad">The first solved problem gives the first badge.</p>
                ) : (
                  <ul className="badges">
                    {profile.badges.map((b) => (
                      <li key={b.key}>
                        <Icon name="contests" />
                        <span>
                          <b>{b.name}</b>
                          <small>{b.description}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
            <Heatmap calendar={profile.calendar} streak={profile.streak} />
            <section className="glass">
              <div className="ch">
                <h2>Recently solved</h2>
              </div>
              {profile.recent.length === 0 ? (
                <p className="empty pad">Nothing solved yet.</p>
              ) : (
                <ul className="lines">
                  {profile.recent.map((r) => (
                    <li key={r.slug}>
                      <Link to={`/problems/${r.slug}`}>{r.title}</Link>
                      <span className={`tag t-${r.difficulty[0]}`}>{capitalize(r.difficulty)}</span>
                      <time dateTime={r.at}>{timeAgo(r.at)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
