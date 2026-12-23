import { Link } from 'react-router-dom';
import { VERDICTS, timeAgo } from '../../utils/format';
import { Icon } from '../Icons';

export default function ActivityCard({ activity }) {
  return (
    <section className="glass">
      <div className="ch">
        <h2>Recent submissions</h2>
        <Link to="/submissions">
          All submissions <Icon name="arrow" />
        </Link>
      </div>
      {activity.length === 0 ? (
        <p className="empty pad">Your answers will be listed here after you submit one.</p>
      ) : (
        <ul className="lines">
          {activity.map((item) => (
            <li key={item.id}>
              <Link to={`/problems/${item.slug}`}>{item.title}</Link>
              <span className={`vd ${item.verdict === 'accepted' ? 'ok' : 'bad'}`}>{VERDICTS[item.verdict] || item.verdict}</span>
              <time dateTime={item.at}>{timeAgo(item.at)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
