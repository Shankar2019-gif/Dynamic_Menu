import { createHttpError } from './httpError.js';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCredentials({ name, email, password }) {
  if (typeof name !== 'string' || name.trim().length < 2) {
    return 'Name must be at least 2 characters long.';
  }
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return 'Please provide a valid email address.';
  }
  if (typeof password !== 'string' || password.length < 6) {
    return 'Password must be at least 6 characters long.';
  }
  return null;
}

/** Normalize a route path to start with a single leading slash without trailing slash. */
export function normalizeRoutePath(rawRoute, { required = false } = {}) {
  const trimmed = String(rawRoute || '')
    .trim()
    .replace(/\/{2,}/g, '/');
  if (required && !trimmed) {
    throw createHttpError(400, 'Field "route" is required.');
  }
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash;
}

/** Normalize an identifier slug (letters, digits, dots, underscores, hyphens). */
export function normalizeSlug(rawValue, fieldName) {
  const normalized = String(rawValue || '')
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(normalized)) {
    throw createHttpError(
      400,
      `Field "${fieldName}" must start with a letter or digit and use only lowercase letters, numbers, dots, underscores, or hyphens.`
    );
  }
  return normalized;
}
