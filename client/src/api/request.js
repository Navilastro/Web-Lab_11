const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '');

let authToken = null;
let unauthorizedHandler = null;

export function setAuthToken(token) {
  authToken = token || null;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export async function request(path, options = {}) {
  const { method = 'GET', body, headers: extraHeaders = {} } = options;
  const headers = {
    Accept: 'application/json',
    ...extraHeaders,
  };

  const hadToken = Boolean(authToken);
  if (hadToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let requestBody;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: requestBody,
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = response.status === 204 ? null : isJson ? await response.json() : null;

  if (response.status === 401 && hadToken && unauthorizedHandler) {
    unauthorizedHandler();
  }

  if (!response.ok) {
    const message = data?.error || data?.message || `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}
