import { Icon } from '../Icons';
import { Crystal, Rocket, Stars } from '../Graphics';
import { monthYear } from '../../utils/format';

export default function Hero({ username, joinedAt, streak }) {
  return (
    <section className="glass hero">
      <Stars />
      <div className="txt">
        <h1>
          Welcome back, {username}! <Rocket />
        </h1>
        <p>Keep coding. Build your dream.</p>
        <div className="hmeta">
          <span>
            <Icon name="cal" />
            Joined: {monthYear(joinedAt)}
          </span>
          <i className="sep" />
          <span className="fl">
            <Icon name="flame" />
            Streak: {streak} {streak === 1 ? 'day' : 'days'}
          </span>
        </div>
      </div>
      <Crystal />
      <div className="quote">
        &ldquo;Code today,
        <br />
        Lead tomorrow.&rdquo;
        <small>&ndash; CodeSphere</small>
      </div>
    </section>
  );
}
