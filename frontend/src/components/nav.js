// Icon, name and address of every section.
export const PUBLIC = [
  ['problems', 'Problems', '/problems'],
  ['leaderboard', 'Leaderboard', '/leaderboard']
];

export const PRIVATE = [
  ['home', 'Dashboard', '/dashboard'],
  ['roadmap', 'Roadmap', '/roadmap'],
  ['clock', 'Mock test', '/mock'],
  ['discuss', 'Discuss', '/discuss'],
  ['analytics', 'Submissions', '/submissions'],
  ['settings', 'Settings', '/settings']
];

export const ADMIN = ['admin', 'Admin', '/admin'];

const named = (name) => [...PUBLIC, ...PRIVATE].find((item) => item[1] === name);

export const SIDE = ['Dashboard', 'Problems', 'Roadmap', 'Mock test', 'Discuss', 'Leaderboard', 'Submissions'].map(named);
export const DOCK = ['Dashboard', 'Problems', 'Roadmap', 'Mock test', 'Discuss'].map(named);
export const SETTINGS = named('Settings');
