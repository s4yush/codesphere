import { APP, forget, keepSession, savePage, savedPage, sessionHeaders } from '#native';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
// Where the website is, for links that people share.
export const SITE = API_BASE || window.location.origin;

const connection = (online) => APP && window.dispatchEvent(new CustomEvent('cs:connection', { detail: online }));

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = { 'X-Requested-With': 'CodeSphere', ...(await sessionHeaders()) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers,
      signal,
      credentials: APP ? 'omit' : API_BASE ? 'include' : 'same-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    const saved = method === 'GET' ? await savedPage(path) : undefined;
    connection(false);
    if (saved !== undefined) return saved;
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }

  connection(true);
  keepSession(response.headers.get('X-Session'));

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('cs:unauthorized'));
    if (response.status === 401) forget();
    throw new ApiError(response.status, data?.error || 'Something went wrong. Try again.');
  }
  if (method === 'GET') savePage(path, data);
  return data;
}

const query = (params) => {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value) search.set(key, value);
  });
  const text = search.toString();
  return text ? `?${text}` : '';
};

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  forgotPassword: (body) => request('/auth/forgot-password', { method: 'POST', body }),
  resetPassword: (body) => request('/auth/reset-password', { method: 'POST', body }),
  verifyEmail: (token) => request('/auth/verify-email', { method: 'POST', body: { token } }),
  resendVerification: () => request('/auth/resend-verification', { method: 'POST' }),
  updateProfile: (body) => request('/auth/profile', { method: 'PUT', body }),
  authOptions: () => request('/auth/options'),
  // A page to visit, not a request: Google asks the visitor there and sends them back.
  googleUrl: (params) => `${API_BASE}/api/auth/google/start${query(params)}`,
  appSession: (body) => request('/auth/app', { method: 'POST', body }),
  deleteAccount: (body) => request('/auth/account', { method: 'DELETE', body }),
  report: (body) => request('/reports', { method: 'POST', body }),
  blocks: () => request('/blocks'),
  block: (username, on) => request(`/users/${encodeURIComponent(username)}/block`, { method: on ? 'PUT' : 'DELETE' }),
  disconnectGoogle: () => request('/auth/google', { method: 'DELETE' }),
  changePassword: (body) => request('/auth/password', { method: 'PUT', body }),
  changeUsername: (username) => request('/auth/username', { method: 'PUT', body: { username } }),
  savePhoto: (image) => request('/auth/avatar', { method: 'PUT', body: { image } }),
  removePhoto: () => request('/auth/avatar', { method: 'DELETE' }),
  photoUrl: (name) => `${API_BASE}/api/avatars/${name}`,
  endOtherSessions: () => request('/auth/end-other-sessions', { method: 'POST' }),
  threads: (params, signal) => request(`/threads${query(params)}`, { signal }),
  thread: (id) => request(`/threads/${id}`),
  createThread: (body) => request('/threads', { method: 'POST', body }),
  updateThread: (id, body) => request(`/threads/${id}`, { method: 'PUT', body }),
  deleteThread: (id) => request(`/threads/${id}`, { method: 'DELETE' }),
  voteThread: (id, on) => request(`/threads/${id}/vote`, { method: on ? 'PUT' : 'DELETE' }),
  addComment: (threadId, body) => request(`/threads/${threadId}/comments`, { method: 'POST', body }),
  updateComment: (id, body) => request(`/comments/${id}`, { method: 'PUT', body: { body } }),
  deleteComment: (id) => request(`/comments/${id}`, { method: 'DELETE' }),
  voteComment: (id, on) => request(`/comments/${id}/vote`, { method: on ? 'PUT' : 'DELETE' }),
  roadmap: () => request('/roadmap'),
  mockTests: () => request('/mock-tests'),
  mockTest: (id) => request(`/mock-tests/${id}`),
  startMockTest: (body) => request('/mock-tests', { method: 'POST', body }),
  finishMockTest: (id) => request(`/mock-tests/${id}/finish`, { method: 'POST' }),
  tags: () => request('/tags'),
  daily: () => request('/daily'),
  submission: (id) => request(`/submissions/${id}`),
  bookmark: (slug, on) => request(`/problems/${slug}/bookmark`, { method: on ? 'PUT' : 'DELETE' }),
  profile: (username) => request(`/users/${encodeURIComponent(username)}`),
  pageview: (path) => request('/analytics/pageview', { method: 'POST', body: { path } }).catch(() => null),
  categories: () => request('/categories'),
  languages: () => request('/languages'),
  problems: (params, signal) => request(`/problems${query(params)}`, { signal }),
  problem: (slug) => request(`/problems/${slug}`),
  run: (slug, body) => request(`/problems/${slug}/run`, { method: 'POST', body }),
  submit: (slug, body) => request(`/problems/${slug}/submit`, { method: 'POST', body }),
  submissions: (params) => request(`/submissions${query(params)}`),
  dashboard: (range, signal) => request(`/dashboard${query({ range })}`, { signal }),
  leaderboard: (params) => request(`/leaderboard${query(params)}`),
  streak: () => request('/streak'),
  speed: (id) => request(`/submissions/${id}/speed`),
  note: (slug) => request(`/problems/${slug}/note`),
  saveNote: (slug, body) => request(`/problems/${slug}/note`, { method: 'PUT', body: { body } }),
  admin: {
    problems: () => request('/admin/problems'),
    problem: (id) => request(`/admin/problems/${id}`),
    createProblem: (body) => request('/admin/problems', { method: 'POST', body }),
    updateProblem: (id, body) => request(`/admin/problems/${id}`, { method: 'PUT', body }),
    deleteProblem: (id) => request(`/admin/problems/${id}`, { method: 'DELETE' }),
    verify: (id, body) => request(`/admin/problems/${id}/verify`, { method: 'POST', body }),
    createCategory: (name) => request('/admin/categories', { method: 'POST', body: { name } }),
    deleteCategory: (id) => request(`/admin/categories/${id}`, { method: 'DELETE' }),
    traffic: () => request('/admin/traffic'),
    importProblems: (problems) => request('/admin/import', { method: 'POST', body: { problems } }),
    users: (q) => request(`/admin/users${query({ q })}`),
    updateUser: (id, body) => request(`/admin/users/${id}`, { method: 'PUT', body }),
    updateThread: (id, body) => request(`/admin/threads/${id}`, { method: 'PUT', body }),
    stats: () => request('/admin/stats'),
    reports: () => request('/admin/reports'),
    closeReport: (id) => request(`/admin/reports/${id}`, { method: 'DELETE' })
  }
};
