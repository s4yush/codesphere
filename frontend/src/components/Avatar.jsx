// The colour comes from the name, so a person looks the same everywhere.
export default function Avatar({ name = '', size = '' }) {
  let hash = 0;
  for (const letter of name.toLowerCase()) hash = (hash * 31 + letter.charCodeAt(0)) % 360;
  return (
    <span className={`av ${size}`.trim()} style={{ background: `linear-gradient(135deg, hsl(${hash} 52% 46%), hsl(${(hash + 48) % 360} 56% 32%))` }} aria-hidden="true">
      {name.slice(0, 2)}
    </span>
  );
}
