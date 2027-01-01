import { apiRequest } from './apiClient.js';

export function registerAccount(details) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    authScope: null,
    body: JSON.stringify(details),
  });
}

export function loginAccount(credentials) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    authScope: null,
    body: JSON.stringify(credentials),
  });
}
