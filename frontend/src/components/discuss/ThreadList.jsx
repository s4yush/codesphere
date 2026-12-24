import { Link } from 'react-router-dom';
import { timeAgo } from '../../utils/format';
import Flag from '../Flag';
import { Icon } from '../Icons';
import { TOPICS } from './topics';

export default function ThreadList({ threads, showProblem = true }) {
  return (
    <ul className="threads">
      {threads.map((t) => (
        <li key={t.id}>
          <span className={`votes${t.voted ? ' on' : ''}`} title={`${t.votes} ${t.votes === 1 ? 'vote' : 'votes'}`}>
            <Icon name="up" />
            {t.votes}
          </span>
          <div>
            <Link to={`/discuss/${t.id}`}>{t.title}</Link>
            <p className="by">
              {t.pinned && <span className="tagchip pin">Pinned</span>}
              {t.locked && <span className="tagchip">Locked</span>}
              <span className="tagchip">{TOPICS[t.topic]}</span>
              <span>
                <Flag code={t.author.country} /> {t.author.username}, {timeAgo(t.createdAt)}
              </span>
              {showProblem && t.problem && <Link to={`/problems/${t.problem.slug}`}>{t.problem.title}</Link>}
            </p>
          </div>
          <span className="cat">
            {t.replies} {t.replies === 1 ? 'reply' : 'replies'}
          </span>
        </li>
      ))}
    </ul>
  );
}
