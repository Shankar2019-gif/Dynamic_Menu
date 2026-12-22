import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';

const JWT_SECRET =
  process.env.JWT_SECRET || 'shiwansh-solution-dev-secret-change-in-production';
const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours

function toBase64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64Url(input) {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLength), 'base64').toString('utf8');
}

/** Hash a plaintext password using scrypt with a per-user random 16-byte salt. */
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

/** Verify a plaintext password against a stored `salt:hash` string in constant time. */
export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;

  const expectedBuffer = Buffer.from(keyHex, 'hex');
  const actualBuffer = scryptSync(password, salt, 64);
  if (expectedBuffer.length !== actualBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, actualBuffer);
}

/** Sign a compact HS256 JWT token containing user identity and role claims. */
export function signAuthToken(user) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = toBase64Url(
    JSON.stringify({
      sub: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
      iat: nowSeconds,
      exp: nowSeconds + TOKEN_TTL_SECONDS,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signature = createHmac('sha256', JWT_SECRET)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${signingInput}.${signature}`;
}

/** Verify an HS256 JWT token and return its decoded payload or null if invalid/expired. */
export function verifyAuthToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, providedSig] = parts;
  const signingInput = `${header}.${payload}`;
  const expectedSig = createHmac('sha256', JWT_SECRET)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return null;
  if (!timingSafeEqual(expectedBuf, providedBuf)) return null;

  try {
    const decoded = JSON.parse(fromBase64Url(payload));
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (!decoded.exp || decoded.exp < nowSeconds) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
