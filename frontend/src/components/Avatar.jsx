import { useState } from 'react';
import { api } from '../api/client';

// Without a photo the colour comes from the name, so a person looks the same everywhere.
export default function Avatar({ name = '', photo = '', size = '' }) {
  const [broken, setBroken] = useState('');
  let hash = 0;
  for (const letter of name.toLowerCase()) hash = (hash * 31 + letter.charCodeAt(0)) % 360;
  if (photo && photo !== broken) {
    return <img className={`av ${size}`.trim()} src={api.photoUrl(photo)} alt="" loading="lazy" onError={() => setBroken(photo)} />;
  }
  return (
    <span className={`av ${size}`.trim()} style={{ background: `linear-gradient(135deg, hsl(${hash} 52% 46%), hsl(${(hash + 48) % 360} 56% 32%))` }} aria-hidden="true">
      {name.slice(0, 2)}
    </span>
  );
}
