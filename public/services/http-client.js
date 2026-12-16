let csrfToken;

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function clearCsrfToken() {
  csrfToken = undefined;
}

function buildHeaders(method, body) {
  const headers = {};

  if (body) headers['Content-Type'] = 'application/json';

  if (csrfToken && ['POST', 'PATCH'].includes(method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  return headers;
}

export async function request(path, method = 'GET', body) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: buildHeaders(method, body),
    body: body ? JSON.stringify(body) : undefined,
  });

  const receivedToken = response.headers.get('X-CSRF-Token');
  if (receivedToken) csrfToken = receivedToken;
  if (response.status === 204) return;

  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401) clearCsrfToken();
    throw new ApiError(response.status, result.error);
  }

  return result;
}
