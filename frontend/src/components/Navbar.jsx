import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icons';

export default function Navbar() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const input = useRef(null);
  const [params] = useSearchParams();
  const q = params.get('q') || '';
  const [term, setTerm] = useState(q);

  useEffect(() => setTerm(q), [q]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submit = (event) => {
    event.preventDefault();
    const next = term.trim();
    navigate(next ? `/problems?q=${encodeURIComponent(next)}` : '/problems');
  };

  return (
    <div className="top">
      <form className="glass search" onSubmit={submit} role="search">
        <Icon name="search" />
        <input ref={input} value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search problems, tags..." aria-label="Search problems" />
        <kbd>(Ctrl + K)</kbd>
      </form>
      <Link className="prem" to="/premium">
        <span className="pc">
          <Icon name="crown" />
        </span>
        <span>Go Premium</span>
      </Link>
      <button className="glass ib" type="button" onClick={() => logout()} aria-label="Log out" title="Log out">
        <Icon name="logout" />
      </button>
    </div>
  );
}
