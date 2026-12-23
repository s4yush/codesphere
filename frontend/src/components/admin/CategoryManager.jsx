import { useState } from 'react';
import { api } from '../../api/client';
import { Icon } from '../Icons';

export default function CategoryManager({ categories, onChanged }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const add = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api.admin.createCategory(name);
      setName('');
      onChanged();
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (category) => {
    setError('');
    try {
      await api.admin.deleteCategory(category.id);
      onChanged();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <section className="glass panel">
      <h2>Areas</h2>
      <p className="note">Every question belongs to one area, for example DSA, Language or Problem Solving.</p>
      <form className="bar2" onSubmit={add}>
        <input className="field" placeholder="New area name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
        <button className="btn2 primary" type="submit">
          <Icon name="plus" /> Add area
        </button>
      </form>
      {error && <p className="err">{error}</p>}
      <ul className="arealist">
        {categories.map((category) => (
          <li key={category.id}>
            <span>{category.name}</span>
            <small>{category.count} published</small>
            <button type="button" className="icon-btn" aria-label={`Delete ${category.name}`} onClick={() => remove(category)}>
              <Icon name="trash" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
