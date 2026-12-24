export const capitalize = (text) => (text ? text[0].toUpperCase() + text.slice(1) : '');

export const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K` : String(n));

export function timeAgo(iso) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'min' : 'mins'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export const monthYear = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

export const megabytes = (kb) => `${(kb / 1024).toFixed(1)} MB`;

export const usage = ({ runtimeMs, memoryKb }) => (memoryKb > 0 ? `${runtimeMs} ms, ${megabytes(memoryKb)}` : `${runtimeMs} ms`);

const two = (n) => String(n).padStart(2, '0');

export function clock(seconds) {
  const hours = Math.floor(seconds / 3600);
  const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}

export const VERDICTS = {
  accepted: 'Accepted',
  wrong_answer: 'Wrong Answer',
  compile_error: 'Compile Error',
  runtime_error: 'Runtime Error',
  time_limit: 'Time Limit Exceeded',
  memory_limit: 'Memory Limit Exceeded'
};

const LANGUAGES = { c: 'C', cpp: 'C++', java: 'Java', python: 'Python', javascript: 'JavaScript', go: 'Go', rust: 'Rust' };

export const languageName = (id) => LANGUAGES[id] || id;

export function niceScale(max) {
  if (max <= 4) return { top: 4, step: 1 };
  const raw = max / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const factor = [1, 2, 2.5, 5, 10].find((f) => f * power >= raw);
  const step = factor * power;
  return { top: step * 4, step };
}
