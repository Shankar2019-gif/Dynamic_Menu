const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

const PRIMARY_TOKEN_KEY = 'shiwansh_rbac_token';
const LEGACY_TOKEN_KEYS = {
  user: 'shiwansh_user_token',
  admin: 'shiwansh_admin_token',
  superadmin: 'shiwansh_superadmin_token',
};

function resolveApiUrl(url) {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getStoredToken(scope = null) {
  try {
    if (scope && LEGACY_TOKEN_KEYS[scope]) {
      const scoped = window.localStorage.getItem(LEGACY_TOKEN_KEYS[scope]);
      if (scoped) return scoped;
    }
    return window.localStorage.getItem(PRIMARY_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token, scope = null) {
  try {
    if (token) {
      window.localStorage.setItem(PRIMARY_TOKEN_KEY, token);
      if (scope && LEGACY_TOKEN_KEYS[scope]) {
        window.localStorage.setItem(LEGACY_TOKEN_KEYS[scope], token);
      }
    }
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function clearStoredToken(scope = null) {
  try {
    if (scope && LEGACY_TOKEN_KEYS[scope]) {
      window.localStorage.removeItem(LEGACY_TOKEN_KEYS[scope]);
    }
    if (!scope) {
      window.localStorage.removeItem(PRIMARY_TOKEN_KEY);
      Object.values(LEGACY_TOKEN_KEYS).forEach((key) => {
        window.localStorage.removeItem(key);
      });
    }
  } catch {
    // Ignore storage errors.
  }
}

export async function apiRequest(url, options = {}) {
  const { authScope = 'rbac', headers: customHeaders, ...fetchOptions } = options;
  const token =
    authScope === null
      ? null
      : getStoredToken(authScope === 'rbac' ? null : authScope);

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
    if (
      token &&
      (response.status === 401 || payload.code === 'USER_INACTIVE')
    ) {
      window.dispatchEvent(
        new CustomEvent('shiwansh:auth-invalid', {
          detail: { status: response.status, code: payload.code },
        })
      );
    }

    const err = new Error(
      payload.message || `Request failed (${response.status})`
    );
    err.status = response.status;
    err.code = payload.code;
    throw err;
  }
  return payload;
}
