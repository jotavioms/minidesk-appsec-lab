import { request } from './http-client.js';

export function fetchUser() {
  return request('/me');
}

export function signIn(credentials) {
  return request('/login', 'POST', credentials);
}

export function signOut() {
  return request('/logout', 'POST');
}
