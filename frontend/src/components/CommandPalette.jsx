import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { toggleTheme } from '../hooks/useTheme';
import { capitalize } from '../utils/format';
import { Icon } from './Icons';
import { ADMIN, PUBLIC, PRIVATE } from './nav';

const matches = (text, words) => words.every((word) => text.includes(word));

export default function CommandPalette({ onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const box = useRef(null);
  const list = useRef(null);
  const [term, setTerm] = useState('');
  const [problems, setProblems] = useState([]);
  const [picked, setPicked] = useState(0);

  useEffect(() => {
    box.current.showModal();
    api.problems().then(setProblems).catch(() => setProblems([]));
  }, []);

  const groups = useMemo(() => {
    const words = term.toLowerCase().split(/\s+/).filter(Boolean);
    const go = (path) => () => navigate(path);
    const pages = [...PUBLIC, ...(user ? PRIVATE : []), ...(user?.role === 'admin' ? [ADMIN] : [])].map(([icon, name, path]) => ({ icon, name, run: go(path) }));
    const open = problems.filter((p) => !p.solved);
    const from = open.length > 0 ? open : problems;
    const actions = [
      ...(from.length > 0 ? [{ icon: 'shuffle', name: 'Pick a random problem', run: () => navigate(`/problems/${from[Math.floor(Math.random() * from.length)].slug}`) }] : []),
      { icon: 'sun', name: 'Switch between light and dark', run: toggleTheme },
      ...(user
        ? [
            { icon: 'plus', name: 'Start a discussion', run: go('/discuss/new') },
            { icon: 'user', name: 'Open my profile', run: go(`/u/${user.username}`) },
            { icon: 'logout', name: 'Log out', run: () => logout() }
          ]
        : [
            { icon: 'user', name: 'Log in', run: go('/login') },
            { icon: 'plus', name: 'Create an account', run: go('/register') }
          ])
    ];
    const found = problems
      .filter((p) => matches(`${p.id} ${p.title} ${p.tags.join(' ')} ${p.category} ${p.difficulty}`.toLowerCase(), words))
      .slice(0, words.length > 0 ? 8 : 4)
      .map((p) => ({ icon: p.solved ? 'check' : 'code', name: p.title, level: p.difficulty, run: go(`/problems/${p.slug}`) }));
    const named = (items) => items.filter((item) => matches(item.name.toLowerCase(), words));
    return [
      ['Problems', found],
      ['Pages', named(pages)],
      ['Actions', named(actions)]
    ].filter(([, items]) => items.length > 0);
  }, [term, problems, user, navigate, logout]);

  const flat = groups.flatMap(([, items]) => items);
  const current = Math.min(picked, Math.max(0, flat.length - 1));

  useEffect(() => {
    list.current.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [current, term]);

  const choose = (item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (flat.length > 0) setPicked((current + (event.key === 'ArrowDown' ? 1 : flat.length - 1)) % flat.length);
    } else if (event.key === 'Enter' && flat[current]) {
      event.preventDefault();
      choose(flat[current]);
    }
  };

  return (
    <dialog ref={box} className="pal" aria-label="Search and commands" onClose={onClose} onClick={(event) => event.target === box.current && onClose()} onKeyDown={onKeyDown}>
      <label>
        <Icon name="search" />
        <input
          autoFocus
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            setPicked(0);
          }}
          placeholder="Search problems, pages and actions"
          aria-label="Search"
          role="combobox"
          aria-expanded="true"
          aria-controls="pal-list"
          aria-activedescendant={flat[current] ? `pal-${current}` : undefined}
          maxLength={80}
        />
        <kbd>Esc</kbd>
      </label>
      <ul id="pal-list" role="listbox" ref={list}>
        {flat.length === 0 && <li role="presentation">Nothing matches &ldquo;{term}&rdquo;.</li>}
        {groups.map(([title, items]) => [
          <li key={title} role="presentation">
            {title}
          </li>,
          ...items.map((item) => {
            const index = flat.indexOf(item);
            return (
              <li key={`${title}${index}`} id={`pal-${index}`} role="option" aria-selected={index === current} className="item" onMouseMove={() => index !== current && setPicked(index)} onClick={() => choose(item)}>
                <Icon name={item.icon} />
                <span>{item.name}</span>
                {item.level && <span className={`tag end t-${item.level[0]}`}>{capitalize(item.level)}</span>}
              </li>
            );
          })
        ])}
      </ul>
      <footer>
        <span>
          <kbd>&uarr;</kbd> <kbd>&darr;</kbd> move
        </span>
        <span>
          <kbd>Enter</kbd> open
        </span>
      </footer>
    </dialog>
  );
}
