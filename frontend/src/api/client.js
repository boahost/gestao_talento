// Cliente HTTP fino sobre fetch, com injeção de token e tratamento de erros.
const BASE = '/api';

function getToken() {
  return localStorage.getItem('gt_token');
}

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && !path.startsWith('/auth/login')) {
    localStorage.removeItem('gt_token');
    localStorage.removeItem('gt_user');
    if (location.hash !== '#/login') location.assign('#/login');
    throw new ApiError('Sessão expirada.', 401);
  }

  if (res.status === 204) return null;

  let data = null;
  try { data = await res.json(); } catch { /* sem corpo */ }

  if (!res.ok) {
    throw new ApiError(data?.error || `Erro ${res.status}`, res.status, data);
  }
  return data;
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b),
  put: (p, b) => request('PUT', p, b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
};
