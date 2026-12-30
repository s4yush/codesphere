import { reminder } from '#native';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SUPPORT } from '../../pages/legalContent';

// Only in the phone app: the reminder, and the links that the website has at the bottom of every page.
export default function AppSettings() {
  const [time, setTime] = useState(reminder.get);
  const [error, setError] = useState('');

  const change = async (next) => {
    const before = time;
    setError('');
    setTime(next);
    try {
      await reminder.set(next);
    } catch (e) {
      setTime(before);
      setError(e.message);
    }
  };

  return (
    <>
      <section className="glass panel">
        <h2>Daily reminder</h2>
        <label className="chk">
          <input type="checkbox" checked={time !== ''} onChange={(e) => change(e.target.checked ? '19:00' : '')} />
          Remind me to solve a problem every day
        </label>
        {time && (
          <label className="setrow">
            Time
            <input className="field select" type="time" value={time} onChange={(e) => e.target.value && change(e.target.value)} />
          </label>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
      </section>
      <section className="glass panel">
        <h2>About</h2>
        <ul className="lines box">
          <li>
            <Link to="/privacy">Privacy Policy</Link>
          </li>
          <li>
            <Link to="/terms">Terms</Link>
          </li>
          <li>
            <a href={SUPPORT} target="_blank" rel="noreferrer">
              Help and contact
            </a>
          </li>
        </ul>
      </section>
    </>
  );
}
