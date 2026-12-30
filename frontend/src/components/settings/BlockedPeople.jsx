import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { useUI } from '../../context/UIContext';

export default function BlockedPeople() {
  const { toast } = useUI();
  const [names, setNames] = useState([]);
  useEffect(() => {
    api.blocks().then(setNames).catch(() => null);
  }, []);
  if (names.length === 0) return null;

  const unblock = async (name) => {
    try {
      await api.block(name, false);
      setNames((list) => list.filter((n) => n !== name));
    } catch (e) {
      toast(e.message, 'bad');
    }
  };

  return (
    <section className="glass panel">
      <h2>Blocked people</h2>
      <p className="note">You do not see their discussions and comments.</p>
      <ul className="lines box">
        {names.map((name) => (
          <li key={name}>
            <span>{name}</span>
            <button type="button" className="btn2 slim" onClick={() => unblock(name)}>
              Unblock
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
