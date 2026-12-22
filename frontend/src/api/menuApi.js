import { apiRequest } from './apiClient.js';

export async function fetchMenus({ activeOnly = false } = {}) {
  const query = activeOnly ? '?activeOnly=true' : '';
  const payload = await apiRequest(`/api/menus${query}`, { authScope: null });
  return Array.isArray(payload.data) ? payload.data : [];
}

export function createMenu(data) {
  return apiRequest('/api/menus', {
    method: 'POST',
    authScope: 'admin',
    body: JSON.stringify(data),
  });
}

export function updateMenu(menuId, updates) {
  return apiRequest(`/api/menus/${menuId}`, {
    method: 'PUT',
    authScope: 'admin',
    body: JSON.stringify(updates),
  });
}

export function deleteMenu(menuId) {
  return apiRequest(`/api/menus/${menuId}`, {
    method: 'DELETE',
    authScope: 'admin',
  });
}
