export function Logo({ size = 56 }) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden="true">
      <path d="M28 6l17 9.5v25L28 50 11 40.5v-25z" fill="none" stroke="url(#gBrand)" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M23 21l-7 7 7 7M33 21l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 19l-4 18" stroke="url(#gBrand)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const MEDALS = { 1: 'gGold', 2: 'gSil', 3: 'gBro' };

export function Medal({ rank }) {
  const fill = MEDALS[rank] || 'gSil';
  return (
    <svg className="md" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 2l12 7v14l-12 7L4 23V9z" fill={`url(#${fill})`} stroke="rgba(255,255,255,.5)" strokeWidth="1" />
      <text x="16" y="21" textAnchor="middle" fontSize="13" fontWeight="700" fill={fill === 'gSil' ? '#3d4170' : '#5a3a08'}>
        {rank}
      </text>
    </svg>
  );
}
