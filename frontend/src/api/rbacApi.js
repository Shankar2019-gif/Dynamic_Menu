import { apiRequest } from './apiClient.js';

export function fetchMyMenus() {
  return apiRequest('/api/rbac/me/menus', { authScope: 'rbac' });
}

export function fetchMyPermissions() {
  return apiRequest('/api/rbac/me/permissions', { authScope: 'rbac' });
}

/* --------------------------------- Roles ---------------------------------- */

export async function fetchRoles() {
  const payload = await apiRequest('/api/rbac/roles', { authScope: 'rbac' });
  return Array.isArray(payload.data) ? payload.data : [];
}

export function createRole(details) {
  return apiRequest('/api/rbac/roles', {
    method: 'POST',
    authScope: 'rbac',
    body: JSON.stringify(details),
  });
}

export function updateRole(roleId, updates) {
  return apiRequest(`/api/rbac/roles/${encodeURIComponent(roleId)}`, {
    method: 'PUT',
    authScope: 'rbac',
    body: JSON.stringify(updates),
  });
}

export function deleteRole(roleId) {
  return apiRequest(`/api/rbac/roles/${encodeURIComponent(roleId)}`, {
    method: 'DELETE',
    authScope: 'rbac',
  });
}

/* --------------------------- Permission Actions --------------------------- */

export async function fetchPermissionActions() {
  const payload = await apiRequest('/api/rbac/permissions', {
    authScope: 'rbac',
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export function createPermissionAction(details) {
  return apiRequest('/api/rbac/permissions', {
    method: 'POST',
    authScope: 'rbac',
    body: JSON.stringify(details),
  });
}

/* ----------------------------- Menu Catalogue ----------------------------- */

export async function fetchRbacMenus() {
  const payload = await apiRequest('/api/rbac/menus', { authScope: 'rbac' });
  return Array.isArray(payload.data) ? payload.data : [];
}

export function createRbacMenu(details) {
  return apiRequest('/api/rbac/menus', {
    method: 'POST',
    authScope: 'rbac',
    body: JSON.stringify(details),
  });
}

export function updateRbacMenu(menuId, updates) {
  return apiRequest(`/api/rbac/menus/${encodeURIComponent(menuId)}`, {
    method: 'PUT',
    authScope: 'rbac',
    body: JSON.stringify(updates),
  });
}

export function deactivateRbacMenu(menuId) {
  return apiRequest(
    `/api/rbac/menus/${encodeURIComponent(menuId)}/deactivate`,
    {
      method: 'POST',
      authScope: 'rbac',
    }
  );
}

export function deleteRbacMenu(menuId) {
  return apiRequest(`/api/rbac/menus/${encodeURIComponent(menuId)}`, {
    method: 'DELETE',
    authScope: 'rbac',
  });
}

/* ------------------------- Role Permission Matrix ------------------------- */

export function fetchRolePermissionsMatrix(roleId) {
  return apiRequest(
    `/api/rbac/roles/${encodeURIComponent(roleId)}/permissions`,
    { authScope: 'rbac' }
  );
}

export function updateRolePermissionsMatrix(roleId, matrixPayload) {
  return apiRequest(
    `/api/rbac/roles/${encodeURIComponent(roleId)}/permissions`,
    {
      method: 'PUT',
      authScope: 'rbac',
      body: JSON.stringify(matrixPayload),
    }
  );
}

/* ------------------------- Users, Roles & Overrides ----------------------- */

export async function fetchRbacUsers() {
  const payload = await apiRequest('/api/rbac/users', { authScope: 'rbac' });
  return Array.isArray(payload.data) ? payload.data : [];
}

export function createRbacUser(details) {
  return apiRequest('/api/rbac/users', {
    method: 'POST',
    authScope: 'rbac',
    body: JSON.stringify(details),
  });
}

export function assignUserRoles(userId, roleIds) {
  return apiRequest(`/api/rbac/users/${encodeURIComponent(userId)}/roles`, {
    method: 'PUT',
    authScope: 'rbac',
    body: JSON.stringify({ roleIds }),
  });
}

export function updateUserStatus(userId, status) {
  return apiRequest(`/api/rbac/users/${encodeURIComponent(userId)}/status`, {
    method: 'PUT',
    authScope: 'rbac',
    body: JSON.stringify({ status }),
  });
}

export function fetchUserOverrides(userId) {
  return apiRequest(
    `/api/rbac/users/${encodeURIComponent(userId)}/overrides`,
    { authScope: 'rbac' }
  );
}

export function updateUserOverrides(userId, overrides) {
  return apiRequest(
    `/api/rbac/users/${encodeURIComponent(userId)}/overrides`,
    {
      method: 'PUT',
      authScope: 'rbac',
      body: JSON.stringify({ overrides }),
    }
  );
}

/* ------------------------------- Audit Logs ------------------------------- */

export async function fetchAuditLogs(params = {}) {
  const search = new URLSearchParams();
  if (params.entityKey) search.set('entityKey', params.entityKey);
  if (params.actorUserId) search.set('actorUserId', params.actorUserId);
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  const payload = await apiRequest(
    `/api/rbac/audit-logs${qs ? `?${qs}` : ''}`,
    { authScope: 'rbac' }
  );
  return Array.isArray(payload.data) ? payload.data : [];
}
