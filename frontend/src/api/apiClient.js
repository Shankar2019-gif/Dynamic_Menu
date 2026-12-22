const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

const AUTH_TOKEN_KEYS = {
  user: 'shiwansh_user_token',
  admin: 'shiwansh_admin_token',
};

function resolveApiUrl(url) {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

function resolveKey(scope) {
  return AUTH_TOKEN_KEYS[scope] || AUTH_TOKEN_KEYS.user;
}

export function getStoredToken(scope = 'user') {
  try {
    return window.localStorage.getItem(resolveKey(scope));
  } catch {
    return null;
  }
}

export function setStoredToken(token, scope = 'user') {
  try {
    if (token) {
      window.localStorage.setItem(resolveKey(scope), token);
    }
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function clearStoredToken(scope = 'user') {
  try {
    window.localStorage.removeItem(resolveKey(scope));
  } catch {
    // Ignore storage errors.
  }
}

export async function apiRequest(url, options = {}) {
  const { authScope = 'user', headers: customHeaders, ...fetchOptions } = options;
  const token = authScope ? getStoredToken(authScope) : null;

  const headers = {
    ...(fetchOptions.body !== undefined
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
  };

  const response = await fetch(resolveApiUrl(url), {
    ...fetchOptions,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(
      payload.message || `Request failed (${response.status})`
    );
    err.status = response.status;
    err.code = payload.code;
    throw err;
  }
  return payload;
}
