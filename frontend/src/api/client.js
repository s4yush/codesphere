const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = { 'X-Requested-With': 'CodeSphere' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers,
      signal,
      credentials: API_BASE ? 'include' : 'same-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }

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
    throw new ApiError(response.status, data?.error || 'Something went wrong. Try again.');
  }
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
  updateProfile: (isPublic) => request('/auth/profile', { method: 'PUT', body: { public: isPublic } }),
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
  leaderboard: () => request('/leaderboard'),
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
    stats: () => request('/admin/stats')
  }
};
