import * as authService from '../services/authService.js';
import { signAuthToken } from '../utils/authCrypto.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateCredentials({ name, email, password }) {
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

    return res.status(201).json({
      success: true,
      message: 'User account registered successfully.',
      token,
      user,
    });
  } catch (err) {
    if (err?.code) {
      return res.status(err.statusCode || 400).json({
        success: false,
        code: err.code,
        message: err.message,
      });
    }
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
    if (err?.code) {
      return res.status(err.statusCode || 400).json({
        success: false,
        code: err.code,
        message: err.message,
      });
    }
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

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

    const user = await authService.loginUser({ email, password });
    const token = signAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user,
    });
  } catch (err) {
    if (err?.code) {
      return res.status(err.statusCode || 401).json({
        success: false,
        code: err.code,
        message: err.message,
      });
    }
    return next(err);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const user = await authService.getUserByEmail(req.user.email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists. Please register again.',
      });
    }

    return res.status(200).json({
      success: true,
      user,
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
