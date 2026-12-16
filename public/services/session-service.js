import { clearCsrfToken, request } from './http-client.js';

export function fetchUser() {
  return request('/me');
}

export function signIn(credentials) {
  return request('/login', 'POST', credentials);
}

export async function signOut() {
  await request('/logout', 'POST');
  clearCsrfToken();
}
