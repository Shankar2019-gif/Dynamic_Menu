import { randomUUID } from 'node:crypto';
import {
  GetCommand,
  PutCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  docClient,
  RBAC_INDEXES,
  RBAC_TABLES,
} from '../config/dynamodb.js';
import {
  queryAllPages,
  runTransactWriteInChunks,
  scanAllPages,
} from '../utils/dynamo.js';
import { createHttpError } from '../utils/httpError.js';
import { normalizeSlug } from '../utils/validation.js';
import { getUserById } from './authService.js';
import {
  bumpUsersAuthorizationVersion,
  getRolePermissions,
  getUserEffectiveAccess,
  invalidateRoleCache,
  listAllRoles,
  writeAuditLog,
} from './rbacService.js';

export const SUPER_ADMIN_ROLE_ID = 'role-super-admin';

export async function isCallerSuperAdmin(actorUserId) {
  if (!actorUserId) return false;
  const access = await getUserEffectiveAccess(actorUserId);
  return access.roles.some((r) => r.roleId === SUPER_ADMIN_ROLE_ID);
}

export async function getRoleByIdRaw(roleId) {
  const res = await docClient.send(
    new GetCommand({
      TableName: RBAC_TABLES.roles,
      Key: { roleId: String(roleId) },
    })
  );
  return res.Item ?? null;
}

export async function getAssignedUserIdsForRole(roleId) {
  const rows = await queryAllPages({
    TableName: RBAC_TABLES.userRoles,
    IndexName: RBAC_INDEXES.userRolesByRoleId,
    KeyConditionExpression: 'roleId = :roleId',
    ExpressionAttributeValues: { ':roleId': String(roleId) },
  });
  return rows
    .filter((row) => (row.status || 'ACTIVE') === 'ACTIVE')
    .map((row) => row.userId);
}

export async function ensureAnotherActiveSuperAdminExists(excludedUserId) {
  const superAdminIds = await getAssignedUserIdsForRole(SUPER_ADMIN_ROLE_ID);
  const candidates = superAdminIds.filter((id) => id !== excludedUserId);

  for (const candidateId of candidates) {
    const user = await getUserById(candidateId);
    if (user && (user.status || 'ACTIVE') === 'ACTIVE') {
      return true;
    }
  }
  return false;
}

export async function listRolesAdmin() {
  return listAllRoles();
}

export async function createRoleAdmin({
  roleId,
  name,
  description = '',
  actor,
}) {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) {
    throw createHttpError(400, 'Role name must be at least 2 characters long.');
  }

  const slugBase = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const resolvedRoleId = roleId
    ? normalizeSlug(roleId, 'roleId')
    : `role-${slugBase || randomUUID().slice(0, 8)}`;

  const now = new Date().toISOString();
  const item = {
    roleId: resolvedRoleId,
    name: cleanName,
    description: String(description || '').trim(),
    status: 'ACTIVE',
    isSystem: false,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await docClient.send(
      new PutCommand({
        TableName: RBAC_TABLES.roles,
        Item: item,
        ConditionExpression: 'attribute_not_exists(roleId)',
      })
    );
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      throw createHttpError(409, `Role "${resolvedRoleId}" already exists.`, {
        code: 'ROLE_EXISTS',
      });
    }
    throw err;
  }

  invalidateRoleCache(resolvedRoleId);
  await writeAuditLog({
    entityKey: `ROLE#${resolvedRoleId}`,
    action: 'ROLE_CREATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: { roleId: resolvedRoleId, name: cleanName },
  });

  return item;
}

export async function updateRoleAdmin(
  roleId,
  { name, description, status },
  actor
) {
  const existing = await getRoleByIdRaw(roleId);
  if (!existing) {
    throw createHttpError(404, `Role "${roleId}" was not found.`);
  }

  if (
    roleId === SUPER_ADMIN_ROLE_ID &&
    status !== undefined &&
    String(status).toUpperCase() !== 'ACTIVE'
  ) {
    throw createHttpError(400, 'The Super Admin role cannot be deactivated.', {
      code: 'PROTECTED_ROLE',
    });
  }

  const updates = [];
  const names = {};
  const values = {};

  if (name !== undefined) {
    const cleanName = String(name).trim();
    if (cleanName.length < 2) {
      throw createHttpError(400, 'Role name must be at least 2 characters long.');
    }
    updates.push('#name = :name');
    names['#name'] = 'name';
    values[':name'] = cleanName;
  }

  if (description !== undefined) {
    updates.push('#description = :description');
    names['#description'] = 'description';
    values[':description'] = String(description).trim();
  }

  let normalizedStatus = existing.status || 'ACTIVE';
  if (status !== undefined) {
    normalizedStatus = String(status).trim().toUpperCase();
    if (!['ACTIVE', 'INACTIVE'].includes(normalizedStatus)) {
      throw createHttpError(400, 'Status must be ACTIVE or INACTIVE.');
    }
    updates.push('#status = :status');
    names['#status'] = 'status';
    values[':status'] = normalizedStatus;
  }

  if (updates.length === 0) {
    throw createHttpError(
      400,
      'Provide at least one field to update: name, description, or status.'
    );
  }

  const now = new Date().toISOString();
  updates.push('#updatedAt = :updatedAt');
  names['#updatedAt'] = 'updatedAt';
  values[':updatedAt'] = now;

  const res = await docClient.send(
    new UpdateCommand({
      TableName: RBAC_TABLES.roles,
      Key: { roleId },
      UpdateExpression: `SET ${updates.join(', ')}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
      ConditionExpression: 'attribute_exists(roleId)',
      ReturnValues: 'ALL_NEW',
    })
  );

  invalidateRoleCache(roleId);
  if (status !== undefined && normalizedStatus !== (existing.status || 'ACTIVE')) {
    const affectedUserIds = await getAssignedUserIdsForRole(roleId);
    await bumpUsersAuthorizationVersion(affectedUserIds);
  }

  await writeAuditLog({
    entityKey: `ROLE#${roleId}`,
    action: 'ROLE_UPDATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: {
      roleId,
      name: res.Attributes.name,
      status: res.Attributes.status,
    },
  });

  return res.Attributes;
}

export async function deleteRoleAdmin(roleId, actor) {
  const existing = await getRoleByIdRaw(roleId);
  if (!existing) {
    throw createHttpError(404, `Role "${roleId}" was not found.`);
  }
  if (existing.isSystem) {
    throw createHttpError(400, 'System starter roles cannot be deleted.');
  }

  const assignedUsers = await getAssignedUserIdsForRole(roleId);
  if (assignedUsers.length > 0) {
    throw createHttpError(
      409,
      `Cannot delete role "${existing.name}" while ${assignedUsers.length} user(s) are assigned to it. Reassign users or deactivate the role instead.`,
      { code: 'ROLE_IN_USE' }
    );
  }

  const existingPerms = await getRolePermissions(roleId, { forceRefresh: true });
  const transactItems = [
    { Delete: { TableName: RBAC_TABLES.roles, Key: { roleId } } },
    ...existingPerms.map((p) => ({
      Delete: {
        TableName: RBAC_TABLES.rolePermissions,
        Key: { roleId, menuPermissionKey: p.menuPermissionKey },
      },
    })),
  ];

  await runTransactWriteInChunks(transactItems);
  invalidateRoleCache(roleId);

  await writeAuditLog({
    entityKey: `ROLE#${roleId}`,
    action: 'ROLE_DELETED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: { roleId, name: existing.name },
  });

  return { deletedRoleId: roleId };
}

export async function listPermissionActionsAdmin() {
  const items = await scanAllPages({ TableName: RBAC_TABLES.permissions });
  return items.sort(
    (a, b) =>
      Number(a.sortOrder ?? 100) - Number(b.sortOrder ?? 100) ||
      String(a.name || '').localeCompare(String(b.name || ''))
  );
}

export async function createPermissionActionAdmin({
  permissionCode,
  name,
  description = '',
  sortOrder = 200,
  actor,
}) {
  const cleanCode = normalizeSlug(permissionCode, 'permissionCode');
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) {
    throw createHttpError(
      400,
      'Permission display name must be at least 2 characters long.'
    );
  }

  const now = new Date().toISOString();
  const item = {
    permissionCode: cleanCode,
    name: cleanName,
    description: String(description || '').trim(),
    sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 200,
    isSystem: false,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await docClient.send(
      new PutCommand({
        TableName: RBAC_TABLES.permissions,
        Item: item,
        ConditionExpression: 'attribute_not_exists(permissionCode)',
      })
    );
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      throw createHttpError(
        409,
        `Permission code "${cleanCode}" already exists.`,
        { code: 'PERMISSION_EXISTS' }
      );
    }
    throw err;
  }

  await writeAuditLog({
    entityKey: `PERMISSION#${cleanCode}`,
    action: 'PERMISSION_ACTION_CREATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: { permissionCode: cleanCode, name: cleanName },
  });

  return item;
}
