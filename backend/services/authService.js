import { randomUUID } from 'node:crypto';
import {
  GetCommand,
  PutCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  docClient,
  RBAC_INDEXES,
  RBAC_TABLES,
  USERS_TABLE_NAME,
} from '../config/dynamodb.js';
import { ensureUsersTableAndIndex } from '../config/rbacSchema.js';
import { LEGACY_ROLE_TO_RBAC_ROLE_ID } from '../data/rbacSeedData.js';
import { hashPassword, verifyPassword } from '../utils/authCrypto.js';
import { scanAllPages } from '../utils/dynamo.js';
import { createHttpError } from '../utils/httpError.js';

export const VALID_ROLES = ['user', 'admin', 'superadmin'];

export function getDefaultProvisionedAccounts() {
  return [
    {
      name:
        process.env.USER_NAME ||
        process.env.EMPLOYEE_NAME ||
        'Shiwansh Employee',
      email:
        process.env.USER_EMAIL ||
        process.env.EMPLOYEE_EMAIL ||
        'employee@shiwanshsolution.com',
      password:
        process.env.USER_PASSWORD ||
        process.env.EMPLOYEE_PASSWORD ||
        'Employee@123',
      role: 'user',
    },
    {
      name: process.env.ADMIN_NAME || 'Shiwansh Admin',
      email: process.env.ADMIN_EMAIL || 'admin@shiwanshsolution.com',
      password: process.env.ADMIN_PASSWORD || 'Admin@123',
      role: 'admin',
    },
    {
      name: process.env.SUPERADMIN_NAME || 'Shiwansh Super Admin',
      email:
        process.env.SUPERADMIN_EMAIL || 'superadmin@shiwanshsolution.com',
      password: process.env.SUPERADMIN_PASSWORD || 'SuperAdmin@123',
      role: 'superadmin',
    },
  ];
}

let tableReadyPromise = null;
let defaultAdminsSeededPromise = null;

function attachTableContext(err) {
  if (err && typeof err === 'object' && !err.tableName) {
    err.tableName = USERS_TABLE_NAME;
    err.partitionKey = 'email';
  }
  return err;
}

export function sanitizeUser(item) {
  if (!item) return null;
  return {
    userId: item.userId,
    name: item.name,
    email: item.email,
    role: item.role,
    status: item.status || 'ACTIVE',
    authorizationVersion: Number(item.authorizationVersion || 1),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

/**
 * Ensure the DynamoDB users table (partition key: `email` String) and `userId-index` GSI exist.
 * Falls through gracefully if the IAM user lacks table management permissions.
 */
export async function ensureUsersTableExists() {
  if (tableReadyPromise) return tableReadyPromise;

  tableReadyPromise = ensureUsersTableAndIndex()
    .then(() => undefined)
    .catch((err) => {
      tableReadyPromise = null;
      throw attachTableContext(err);
    });

  return tableReadyPromise;
}

async function ensureDefaultRbacRoleAssignment(
  userId,
  legacyRole,
  assignedBy = 'system'
) {
  const roleId = LEGACY_ROLE_TO_RBAC_ROLE_ID[legacyRole] || 'role-employee';
  try {
    await docClient.send(
      new PutCommand({
        TableName: RBAC_TABLES.userRoles,
        Item: {
          userId,
          roleId,
          assignedBy,
          assignedAt: new Date().toISOString(),
          status: 'ACTIVE',
        },
        ConditionExpression:
          'attribute_not_exists(userId) AND attribute_not_exists(roleId)',
      })
    );
  } catch (err) {
    const ignored = new Set([
      'ConditionalCheckFailedException',
      'ResourceNotFoundException',
      'AccessDeniedException',
    ]);
    if (!ignored.has(err?.name)) {
      throw err;
    }
  }
}

async function createAccount({
  name,
  email,
  password,
  role,
  assignedBy = 'system',
}) {
  await ensureUsersTableExists();

  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedRole = String(role).trim().toLowerCase();
  const now = new Date().toISOString();

  const item = {
    email: normalizedEmail,
    userId: randomUUID(),
    name: String(name).trim(),
    passwordHash: hashPassword(password),
    role: normalizedRole,
    status: 'ACTIVE',
    authorizationVersion: 1,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await docClient.send(
      new PutCommand({
        TableName: USERS_TABLE_NAME,
        Item: item,
        ConditionExpression: 'attribute_not_exists(email)',
      })
    );
    await ensureDefaultRbacRoleAssignment(
      item.userId,
      normalizedRole,
      assignedBy
    );
    return sanitizeUser(item);
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      throw createHttpError(
        409,
        'An account with this email is already registered.',
        { code: 'EMAIL_EXISTS' }
      );
    }
    throw attachTableContext(err);
  }
}

/** Public self-registration is strictly limited to standard `user` accounts. */
export async function registerUser({ name, email, password }) {
  return createAccount({
    name,
    email,
    password,
    role: 'user',
    assignedBy: 'self-register',
  });
}

/** Privileged account provisioning (used by seeders and Super Admin). */
export async function provisionAccount({
  name,
  email,
  password,
  role,
  assignedBy = 'admin-provision',
}) {
  const normalizedRole = String(role).trim().toLowerCase();
  if (!VALID_ROLES.includes(normalizedRole)) {
    throw createHttpError(
      400,
      `Role must be one of: ${VALID_ROLES.join(', ')}.`
    );
  }
  return createAccount({
    name,
    email,
    password,
    role: normalizedRole,
    assignedBy,
  });
}

/**
 * Ensure default Employee (user), Admin, and Super Admin accounts exist in DynamoDB without
 * overwriting existing accounts. Pass `{ overwrite: true }` from CLI seeder to reset credentials.
 */
export async function seedPrivilegedAccounts({ overwrite = false } = {}) {
  await ensureUsersTableExists();
  const accounts = getDefaultProvisionedAccounts();
  const results = [];

  for (const account of accounts) {
    const normalizedEmail = account.email.trim().toLowerCase();
    const now = new Date().toISOString();
    const existing = await getUserByEmail(normalizedEmail);

    if (existing && !overwrite) {
      results.push({ email: normalizedEmail, role: existing.role, status: 'exists' });
      continue;
    }

    const item = {
      email: normalizedEmail,
      userId: existing?.userId || randomUUID(),
      name: account.name.trim(),
      passwordHash: hashPassword(account.password),
      role: account.role,
      status: existing?.status || 'ACTIVE',
      authorizationVersion: Number(existing?.authorizationVersion || 1),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    await docClient.send(
      new PutCommand({
        TableName: USERS_TABLE_NAME,
        Item: item,
      })
    );
    await ensureDefaultRbacRoleAssignment(item.userId, account.role, 'system-seed');
    results.push({
      email: normalizedEmail,
      role: account.role,
      status: existing ? 'updated' : 'created',
    });
  }

  return results;
}

function ensureDefaultAdminsSeeded() {
  if (!defaultAdminsSeededPromise) {
    defaultAdminsSeededPromise = seedPrivilegedAccounts({ overwrite: false }).catch(
      (err) => {
        defaultAdminsSeededPromise = null;
        throw err;
      }
    );
  }
  return defaultAdminsSeededPromise;
}

export async function loginUser({ email, password }) {
  await ensureDefaultAdminsSeeded();

  const normalizedEmail = String(email).trim().toLowerCase();
  let response;
  try {
    response = await docClient.send(
      new GetCommand({
        TableName: USERS_TABLE_NAME,
        Key: { email: normalizedEmail },
      })
    );
  } catch (err) {
    throw attachTableContext(err);
  }

  const user = response.Item;
  if (!user) {
    throw createHttpError(
      401,
      'This email is not registered yet. Please register first.',
      { code: 'USER_NOT_REGISTERED' }
    );
  }

  if (!verifyPassword(password, user.passwordHash)) {
    throw createHttpError(401, 'Invalid email or password.', {
      code: 'INVALID_CREDENTIALS',
    });
  }

  if ((user.status || 'ACTIVE') !== 'ACTIVE') {
    throw createHttpError(
      403,
      'This user account is inactive. Contact your Super Admin.',
      { code: 'USER_INACTIVE' }
    );
  }

  return sanitizeUser(user);
}

export async function getUserById(userId) {
  await ensureUsersTableExists();
  if (!userId) return null;

  try {
    const response = await docClient.send(
      new QueryCommand({
        TableName: USERS_TABLE_NAME,
        IndexName: RBAC_INDEXES.usersByUserId,
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: { ':userId': String(userId) },
        Limit: 1,
      })
    );
    return sanitizeUser(response.Items?.[0] ?? null);
  } catch (err) {
    // Fallback to filtered scan only if GSI is not yet available (e.g. restricted IAM).
    if (err?.name === 'ValidationException') {
      const matches = await scanAllPages({
        TableName: USERS_TABLE_NAME,
        FilterExpression: 'userId = :userId',
        ExpressionAttributeValues: { ':userId': String(userId) },
      });
      return sanitizeUser(matches[0] ?? null);
    }
    throw attachTableContext(err);
  }
}

export async function getUserByEmail(email) {
  await ensureUsersTableExists();
  const normalizedEmail = String(email).trim().toLowerCase();
  try {
    const response = await docClient.send(
      new GetCommand({
        TableName: USERS_TABLE_NAME,
        Key: { email: normalizedEmail },
      })
    );
    return sanitizeUser(response.Item ?? null);
  } catch (err) {
    throw attachTableContext(err);
  }
}

export async function listAllUsers() {
  await ensureUsersTableExists();
  try {
    const items = await scanAllPages({ TableName: USERS_TABLE_NAME });
    return items
      .map(sanitizeUser)
      .sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
  } catch (err) {
    throw attachTableContext(err);
  }
}
