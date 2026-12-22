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

export function fetchCurrentUser(scope = 'user') {
  return apiRequest('/api/auth/me', { authScope: scope });
}

export async function fetchRegisteredUsers() {
  const payload = await apiRequest('/api/auth/users', { authScope: 'admin' });
  return Array.isArray(payload.data) ? payload.data : [];
}

export function provisionAdminAccount(details) {
  return apiRequest('/api/auth/users', {
    method: 'POST',
    authScope: 'admin',
    body: JSON.stringify(details),
  });
}
