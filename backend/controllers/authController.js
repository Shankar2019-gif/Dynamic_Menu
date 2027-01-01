import * as authService from '../services/authService.js';
import { getUserEffectiveAccess } from '../services/rbacService.js';
import { signAuthToken } from '../utils/authCrypto.js';
import { EMAIL_REGEX, validateCredentials } from '../utils/validation.js';

const PORTAL_ENTRY_LABELS = {
  user: 'Employee Portal (/dashboard)',
  admin: 'Admin Portal (/admin)',
  superadmin: 'Super Admin Portal (/superadmin)',
};

/** Public self-registration: strictly creates a standard `user` account. */
export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    const validationError = validateCredentials({ name, email, password });
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const user = await authService.registerUser({ name, email, password });
    const token = signAuthToken(user);
    const access = await getUserEffectiveAccess(user.userId);

    return res.status(201).json({
      success: true,
      message: 'User account registered successfully.',
      token,
      user,
      roles: access.roles,
    });
  } catch (err) {
    return next(err);
  }
}

/** Super Admin only: provision an admin, superadmin, or user account. */
export async function createPrivilegedUser(req, res, next) {
  try {
    const { name, email, password, role = 'admin' } = req.body || {};
    const validationError = validateCredentials({ name, email, password });
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const normalizedRole = String(role).trim().toLowerCase();
    if (!authService.VALID_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: `Role must be one of: ${authService.VALID_ROLES.join(', ')}.`,
      });
    }

    const created = await authService.provisionAccount({
      name,
      email,
      password,
      role: normalizedRole,
    });

    return res.status(201).json({
      success: true,
      message: `Provisioned ${created.role} account for ${created.email}.`,
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, portal } = req.body || {};

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    if (typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your password.',
      });
    }

    let expectedRole = null;
    if (portal !== undefined && portal !== null && String(portal).trim() !== '') {
      expectedRole = String(portal).trim().toLowerCase();
      if (!authService.VALID_ROLES.includes(expectedRole)) {
        return res.status(400).json({
          success: false,
          message: `Portal must be one of: ${authService.VALID_ROLES.join(', ')}.`,
        });
      }
    }

    const user = await authService.loginUser({ email, password });

    if (expectedRole && user.role !== expectedRole) {
      const targetPortalLabel = PORTAL_ENTRY_LABELS[user.role] || user.role;
      const attemptedPortalLabel =
        PORTAL_ENTRY_LABELS[expectedRole] || expectedRole;
      return res.status(403).json({
        success: false,
        code: 'ROLE_MISMATCH',
        message: `This account has role "${user.role}" and cannot sign in to ${attemptedPortalLabel}. Use ${targetPortalLabel} instead.`,
      });
    }

    const token = signAuthToken(user);
    const access = await getUserEffectiveAccess(user.userId);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user,
      roles: access.roles,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const access = await getUserEffectiveAccess(req.user.userId);
    if (!access.user) {
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists. Please register again.',
      });
    }
    if (!access.active) {
      return res.status(403).json({
        success: false,
        code: 'USER_INACTIVE',
        message: 'This user account is inactive.',
      });
    }

    return res.status(200).json({
      success: true,
      user: access.user,
      roles: access.roles,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await authService.listAllUsers();
    return res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (err) {
    return next(err);
  }
}
