import { Link } from 'react-router-dom';
import { Icon } from '../Icons';
import { capitalize, timeAgo } from '../../utils/format';

export default function ActivityCard({ activity }) {
  return (
    <div className="glass">
      <div className="ch">
        <Icon name="bolt" />
        Recent Activity
        <Link to="/analytics">
          See all <Icon name="arrow" />
        </Link>
      </div>
      <div className="list">
        {activity.length === 0 && <p className="empty">No submissions yet. Solve your first problem to see it here.</p>}
        {activity.map((item) => {
          const ok = item.verdict === 'accepted';
          return (
            <div className="act" key={item.id}>
              <span className={`d${ok ? '' : ' x'}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={ok ? 'M5 12l5 5 9-10' : 'M12 6v7M12 18v.1'} />
                </svg>
              </span>
              <span>{ok ? 'Solved' : 'Attempted'}</span>
              <b>
                <Link to={`/problems/${item.slug}`}>{item.title}</Link>
              </b>
              <time dateTime={item.at}>{timeAgo(item.at)}</time>
              <span className={`tag t-${item.difficulty[0]}`}>{capitalize(item.difficulty)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
