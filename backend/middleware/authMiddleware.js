import { timingSafeEqual } from 'node:crypto';
import { hasAnyPermission, hasPermission } from '../services/rbacService.js';
import { verifyAuthToken } from '../utils/authCrypto.js';

export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please login first.',
    });
  }

  const decoded = verifyAuthToken(token);
  if (!decoded?.sub) {
    return res.status(401).json({
      success: false,
      message: 'Session expired or invalid token. Please login again.',
    });
  }

  req.user = {
    userId: decoded.sub,
    email: decoded.email,
    name: decoded.name,
    role: decoded.role,
  };
  return next();
}

export function optionalAuthenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader) {
    req.user = null;
    return next();
  }
  return authenticate(req, res, next);
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    return next();
  };
}

/**
 * Authorize an authenticated user against DynamoDB RBAC policies for `(menuKey, permissionCode)`.
 */
export function requirePermission(menuKey, permissionCode) {
  return async (req, res, next) => {
    try {
      if (!req.user?.userId) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required. Please login first.',
        });
      }

      const allowed = await hasPermission({
        userId: req.user.userId,
        menuKey,
        permissionCode,
      });

      if (!allowed) {
        return res.status(403).json({
          success: false,
          code: 'PERMISSION_DENIED',
          message: `Access denied. Required permission: ${menuKey}:${permissionCode}.`,
        });
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

/**
 * Authorize an authenticated user if they satisfy at least one `(menuKey, permissionCode)` check.
 */
export function requireAnyPermission(checks) {
  return async (req, res, next) => {
    try {
      if (!req.user?.userId) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required. Please login first.',
        });
      }

      const allowed = await hasAnyPermission(req.user.userId, checks);
      if (!allowed) {
        return res.status(403).json({
          success: false,
          code: 'PERMISSION_DENIED',
          message: 'Access denied.',
        });
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function safeTokenMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') {
    return false;
  }
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Authenticate trusted server-to-server callers (e.g., PHP pages calling `/api/rbac/check`).
 */
export function requireServiceToken(req, res, next) {
  const configuredToken = process.env.RBAC_SERVICE_TOKEN || '';
  if (!configuredToken) {
    return res.status(503).json({
      success: false,
      message: 'Service-to-service RBAC token is not configured on the server.',
    });
  }

  const authHeader = req.headers.authorization || '';
  const [scheme, bearerToken] = authHeader.split(' ');
  const headerToken =
    scheme === 'Bearer' ? bearerToken : req.headers['x-service-token'];

  if (!safeTokenMatch(String(headerToken || ''), configuredToken)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or missing service authorization token.',
    });
  }

  return next();
}
