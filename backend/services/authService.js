import { randomUUID } from 'node:crypto';
import {
  CreateTableCommand,
  DescribeTableCommand,
  waitUntilTableExists,
} from '@aws-sdk/client-dynamodb';
import { GetCommand, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import {
  docClient,
  dynamoClient,
  USERS_TABLE_NAME,
} from '../config/dynamodb.js';
import { hashPassword, verifyPassword } from '../utils/authCrypto.js';

export const VALID_ROLES = ['user', 'admin', 'superadmin'];

export function getDefaultProvisionedAccounts() {
  return [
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

function createHttpError(statusCode, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  Object.assign(err, extra);
  return err;
}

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
    createdAt: item.createdAt,
  };
}

/**
 * Ensure the DynamoDB users table (partition key: `email` String) exists.
 * If the IAM user lacks CreateTable/DescribeTable permission, falls through gracefully
 * so a manually provisioned table still works.
 */
export async function ensureUsersTableExists() {
  if (tableReadyPromise) return tableReadyPromise;

  tableReadyPromise = (async () => {
    try {
      await dynamoClient.send(
        new DescribeTableCommand({ TableName: USERS_TABLE_NAME })
      );
      return;
    } catch (err) {
      if (err?.name === 'AccessDeniedException') {
        return;
      }
      if (err?.name !== 'ResourceNotFoundException') {
        throw attachTableContext(err);
      }
    }

    try {
      await dynamoClient.send(
        new CreateTableCommand({
          TableName: USERS_TABLE_NAME,
          AttributeDefinitions: [{ AttributeName: 'email', AttributeType: 'S' }],
          KeySchema: [{ AttributeName: 'email', KeyType: 'HASH' }],
          BillingMode: 'PAY_PER_REQUEST',
        })
      );
      await waitUntilTableExists(
        { client: dynamoClient, maxWaitTime: 30 },
        { TableName: USERS_TABLE_NAME }
      );
    } catch (err) {
      if (err?.name === 'ResourceInUseException') {
        await waitUntilTableExists(
          { client: dynamoClient, maxWaitTime: 30 },
          { TableName: USERS_TABLE_NAME }
        );
        return;
      }
      if (err?.name === 'AccessDeniedException') {
        return;
      }
      throw attachTableContext(err);
    }
  })().catch((err) => {
    tableReadyPromise = null;
    throw err;
  });

  return tableReadyPromise;
}

async function createAccount({ name, email, password, role }) {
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
  return createAccount({ name, email, password, role: 'user' });
}

/** Privileged account provisioning (used by seeders and Super Admin). */
export async function provisionAccount({ name, email, password, role }) {
  const normalizedRole = String(role).trim().toLowerCase();
  if (!VALID_ROLES.includes(normalizedRole)) {
    throw createHttpError(
      400,
      `Role must be one of: ${VALID_ROLES.join(', ')}.`
    );
  }
  return createAccount({ name, email, password, role: normalizedRole });
}

/**
 * Ensure default Admin & Super Admin accounts exist in DynamoDB without overwriting
 * existing accounts. Pass `{ overwrite: true }` from CLI seeder to reset passwords/roles.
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
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    await docClient.send(
      new PutCommand({
        TableName: USERS_TABLE_NAME,
        Item: item,
      })
    );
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

  return sanitizeUser(user);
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
  const items = [];
  let exclusiveStartKey;

  try {
    do {
      const response = await docClient.send(
        new ScanCommand({
          TableName: USERS_TABLE_NAME,
          ExclusiveStartKey: exclusiveStartKey,
        })
      );
      if (response.Items) {
        items.push(...response.Items.map(sanitizeUser));
      }
      exclusiveStartKey = response.LastEvaluatedKey;
    } while (exclusiveStartKey);
  } catch (err) {
    throw attachTableContext(err);
  }

  return items.sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}
