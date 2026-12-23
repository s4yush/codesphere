import { useMemo } from 'react';
import { PATHS } from './Icons';

export function Logo({ size = 56 }) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden="true">
      <path d="M28 6l17 9.5v25L28 50 11 40.5v-25z" fill="none" stroke="url(#gBrand)" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M23 21l-7 7 7 7M33 21l7 7-7 7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 19l-4 18" stroke="url(#gBrand)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Gem({ glow = 0.9 }) {
  return (
    <svg className="gm" viewBox="-110 -60 220 120" aria-hidden="true">
      <ellipse cx="0" cy="18" rx="100" ry="19" fill="none" stroke="url(#gRing)" strokeWidth="1.4" transform="rotate(-6 0 18)" opacity=".7" />
      <circle r="52" fill="url(#gGlow)" opacity={glow} />
      <g transform="translate(0 -4) scale(.78)">
        <path d="M0-50L40-26 40 26 0 50-40 26-40-26z" fill="url(#gL)" />
        <path d="M-40-26L0-50 40-26 0-2z" fill="url(#gT)" />
        <path d="M0-2L40-26 40 26 0 50z" fill="url(#gR)" />
        <path d="M0-2L-40-26-40 26 0 50z" fill="url(#gL)" opacity=".85" />
        <path d="M0-2L0 50M-40-26L0-2 40-26" stroke="#e8f0ff" strokeWidth=".8" fill="none" opacity=".6" />
        <path d="M-40-26L0-50 40-26" stroke="#fff" strokeWidth="1" fill="none" opacity=".7" />
      </g>
      <path d="M-98 12A98 19 0 0 0 98 24" fill="none" stroke="url(#gRing)" strokeWidth="1.6" transform="rotate(-6 0 18)" />
    </svg>
  );
}

export function Crystal() {
  return (
    <svg className="crys" viewBox="0 0 430 176" aria-hidden="true">
      <circle cx="215" cy="92" r="96" fill="url(#gGlow)" opacity=".85" />
      <ellipse cx="215" cy="96" rx="206" ry="40" fill="none" stroke="url(#gRing)" strokeWidth="2" transform="rotate(-9 215 96)" />
      <g transform="translate(215 88)">
        <path d="M0-68L55-36 55 36 0 68-55 36-55-36z" fill="url(#gL)" />
        <path d="M-55-36L0-68 55-36 0-4z" fill="url(#gT)" />
        <path d="M0-4L55-36 55 36 0 68z" fill="url(#gR)" />
        <path d="M0-4L-55-36-55 36 0 68z" fill="url(#gL)" opacity=".85" />
        <path d="M-27-52L10-20M27-52L-4-14M0-4L0 68" stroke="#fff" strokeWidth="1" fill="none" opacity=".55" />
        <path d="M-55-36L0-68 55-36" stroke="#fff" strokeWidth="1.4" fill="none" opacity=".8" />
      </g>
      <path d="M12 104A203 38 0 0 0 418 82" fill="none" stroke="url(#gRing)" strokeWidth="2.2" transform="rotate(-9 215 96)" />
      <circle cx="388" cy="48" r="2.4" fill="#fff" />
      <circle cx="60" cy="30" r="1.6" fill="#dfe6ff" />
    </svg>
  );
}

export function Stars() {
  const dots = useMemo(() => {
    let seed = 7;
    const next = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    return Array.from({ length: 70 }, () => ({
      cx: `${(next() * 100).toFixed(1)}%`,
      cy: `${(next() * 100).toFixed(1)}%`,
      r: (next() * 1.1 + 0.3).toFixed(2),
      o: (next() * 0.55 + 0.15).toFixed(2)
    }));
  }, []);
  return (
    <svg className="stars" preserveAspectRatio="none" aria-hidden="true">
      {dots.map((d, i) => (
        <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill="#cfd6ff" opacity={d.o} />
      ))}
    </svg>
  );
}

export function Rocket({ className }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <g transform="rotate(45 20 20)">
        <path d="M20 3c6 5 7 13 6 21H14c-1-8 0-16 6-21z" fill="url(#gSil)" />
        <circle cx="20" cy="14" r="3.4" fill="#5b8cf5" />
        <path d="M14 24l-5 6 5-1zM26 24l5 6-5-1z" fill="url(#gRock)" />
        <path d="M17 26h6l-3 9z" fill="url(#gRock)" />
      </g>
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

export function FlameIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS.flame} />
    </svg>
  );
}
