let csrfToken;
let sessionRequests = new AbortController();

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function clearSession() {
  csrfToken = undefined;
  sessionRequests.abort();
  sessionRequests = new AbortController();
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
  const { signal } = sessionRequests;
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    headers: buildHeaders(method, body),
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) return;

  const result = await response.json();
  signal.throwIfAborted();

  if (!response.ok) {
    if (response.status === 401) clearSession();
    throw new ApiError(response.status, result.error);
  }

  const receivedToken = response.headers.get('X-CSRF-Token');
  if (receivedToken) csrfToken = receivedToken;

  return result;
}
