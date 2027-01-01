import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { docClient, RBAC_TABLES } from '../config/dynamodb.js';
import { runTransactWriteInChunks } from '../utils/dynamo.js';
import { createHttpError } from '../utils/httpError.js';
import {
  getUserById,
  listAllUsers,
  provisionAccount,
} from './authService.js';
import {
  ensureAnotherActiveSuperAdminExists,
  isCallerSuperAdmin,
  listPermissionActionsAdmin,
  SUPER_ADMIN_ROLE_ID,
} from './rbacRoleService.js';
import {
  bumpUsersAuthorizationVersion,
  getMenuCatalogue,
  getUserPermissionOverrides,
  getUserRoleAssignments,
  invalidateUserAccessCache,
  listAllRoles,
  writeAuditLog,
} from './rbacService.js';

function getActiveRoleIds(assignments) {
  return assignments
    .filter((a) => (a.status || 'ACTIVE') === 'ACTIVE')
    .map((a) => a.roleId);
}

async function assertSuperAdminEditable(targetUserId, actorUserId, message) {
  const assignments = await getUserRoleAssignments(targetUserId);
  const targetIsSuperAdmin = getActiveRoleIds(assignments).includes(
    SUPER_ADMIN_ROLE_ID
  );
  if (!targetIsSuperAdmin) return false;

  const callerIsSuper = await isCallerSuperAdmin(actorUserId);
  if (!callerIsSuper) {
    throw createHttpError(403, message, { code: 'ESCALATION_BLOCKED' });
  }
  return true;
}

export async function listUsersWithRolesAdmin() {
  const [users, roles] = await Promise.all([listAllUsers(), listAllRoles()]);
  const rolesById = new Map(roles.map((r) => [r.roleId, r]));
  const assignmentsList = await Promise.all(
    users.map((u) => getUserRoleAssignments(u.userId))
  );

  return users.map((user, index) => {
    const assignedRoles = getActiveRoleIds(assignmentsList[index])
      .map((roleId) => rolesById.get(roleId))
      .filter(Boolean)
      .map((r) => ({
        roleId: r.roleId,
        name: r.name,
        status: r.status || 'ACTIVE',
      }));

    return {
      ...user,
      roleIds: assignedRoles.map((r) => r.roleId),
      roles: assignedRoles,
    };
  });
}

async function validateRequestedRoleIds(
  roleIds,
  callerIsSuper,
  currentRoleIds = []
) {
  if (!Array.isArray(roleIds) || roleIds.length === 0) {
    throw createHttpError(400, 'At least one roleId must be assigned to a user.');
  }

  const uniqueRoleIds = [
    ...new Set(roleIds.map((id) => String(id).trim()).filter(Boolean)),
  ];
  if (uniqueRoleIds.length === 0) {
    throw createHttpError(400, 'At least one valid roleId must be provided.');
  }

  const allRoles = await listAllRoles();
  const rolesById = new Map(allRoles.map((r) => [r.roleId, r]));

  for (const roleId of uniqueRoleIds) {
    const role = rolesById.get(roleId);
    if (!role) {
      throw createHttpError(400, `Role "${roleId}" does not exist.`);
    }
    if ((role.status || 'ACTIVE') !== 'ACTIVE') {
      throw createHttpError(
        400,
        `Role "${role.name}" is inactive and cannot be assigned.`
      );
    }
  }

  const hadSuperAdmin = currentRoleIds.includes(SUPER_ADMIN_ROLE_ID);
  const willHaveSuperAdmin = uniqueRoleIds.includes(SUPER_ADMIN_ROLE_ID);

  if (!callerIsSuper && hadSuperAdmin !== willHaveSuperAdmin) {
    throw createHttpError(
      403,
      'Only a Super Admin can assign or remove the Super Admin role.',
      { code: 'ESCALATION_BLOCKED' }
    );
  }

  return uniqueRoleIds;
}

export async function createUserWithRolesAdmin(
  { name, email, password, roleIds = ['role-employee'] },
  actor
) {
  const callerIsSuper = await isCallerSuperAdmin(actor?.userId);
  const uniqueRoleIds = await validateRequestedRoleIds(
    roleIds,
    callerIsSuper,
    []
  );

  // Map primary legacy `role` label for backward-compatible display/login fields.
  let legacyRole = 'user';
  if (uniqueRoleIds.includes(SUPER_ADMIN_ROLE_ID)) {
    legacyRole = 'superadmin';
  } else if (uniqueRoleIds.includes('role-admin')) {
    legacyRole = 'admin';
  }

  const createdUser = await provisionAccount({
    name,
    email,
    password,
    role: legacyRole,
    assignedBy: actor?.userId || 'admin',
  });

  const updated = await assignUserRolesAdmin(
    createdUser.userId,
    uniqueRoleIds,
    actor,
    { skipAudit: true }
  );

  await writeAuditLog({
    entityKey: `USER#${createdUser.userId}`,
    action: 'USER_CREATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: {
      userId: createdUser.userId,
      email: createdUser.email,
      roleIds: uniqueRoleIds,
    },
  });

  return updated;
}

export async function assignUserRolesAdmin(
  userId,
  roleIds,
  actor,
  { skipAudit = false } = {}
) {
  const targetUser = await getUserById(userId);
  if (!targetUser) {
    throw createHttpError(404, `User "${userId}" was not found.`);
  }

  const callerIsSuper = await isCallerSuperAdmin(actor?.userId);
  const existingAssignments = await getUserRoleAssignments(userId);
  const currentRoleIds = getActiveRoleIds(existingAssignments);

  const uniqueRoleIds = await validateRequestedRoleIds(
    roleIds,
    callerIsSuper,
    currentRoleIds
  );

  if (
    currentRoleIds.includes(SUPER_ADMIN_ROLE_ID) &&
    !uniqueRoleIds.includes(SUPER_ADMIN_ROLE_ID)
  ) {
    const hasBackup = await ensureAnotherActiveSuperAdminExists(userId);
    if (!hasBackup) {
      throw createHttpError(
        400,
        'Cannot remove the Super Admin role from the last active Super Admin user.',
        { code: 'LAST_SUPER_ADMIN' }
      );
    }
  }

  const now = new Date().toISOString();
  const existingSet = new Set(existingAssignments.map((a) => a.roleId));
  const desiredSet = new Set(uniqueRoleIds);
  const transactItems = [
    ...Array.from(desiredSet).map((roleId) => ({
      Put: {
        TableName: RBAC_TABLES.userRoles,
        Item: {
          userId,
          roleId,
          assignedBy: actor?.userId || 'system',
          assignedAt: now,
          status: 'ACTIVE',
        },
      },
    })),
    ...Array.from(existingSet)
      .filter((roleId) => !desiredSet.has(roleId))
      .map((roleId) => ({
        Delete: {
          TableName: RBAC_TABLES.userRoles,
          Key: { userId, roleId },
        },
      })),
  ];

  if (transactItems.length > 0) {
    await runTransactWriteInChunks(transactItems);
  }

  await bumpUsersAuthorizationVersion([userId]);

  if (!skipAudit) {
    await writeAuditLog({
      entityKey: `USER#${userId}`,
      action: 'USER_ROLES_UPDATED',
      actorUserId: actor?.userId,
      actorEmail: actor?.email,
      details: {
        userId,
        email: targetUser.email,
        previousRoleIds: currentRoleIds,
        roleIds: uniqueRoleIds,
      },
    });
  }

  const [allRoles, refreshedUser] = await Promise.all([
    listAllRoles(),
    getUserById(userId),
  ]);
  const rolesById = new Map(allRoles.map((r) => [r.roleId, r]));

  return {
    ...refreshedUser,
    roleIds: uniqueRoleIds,
    roles: uniqueRoleIds
      .map((id) => rolesById.get(id))
      .filter(Boolean)
      .map((r) => ({ roleId: r.roleId, name: r.name, status: r.status })),
  };
}

export async function updateUserStatusAdmin(userId, status, actor) {
  const targetUser = await getUserById(userId);
  if (!targetUser) {
    throw createHttpError(404, `User "${userId}" was not found.`);
  }

  const normalizedStatus = String(status || '')
    .trim()
    .toUpperCase();
  if (!['ACTIVE', 'INACTIVE'].includes(normalizedStatus)) {
    throw createHttpError(400, 'Status must be ACTIVE or INACTIVE.');
  }

  const targetIsSuperAdmin = await assertSuperAdminEditable(
    userId,
    actor?.userId,
    'Only a Super Admin can change the status of a Super Admin user.'
  );

  if (targetIsSuperAdmin && normalizedStatus === 'INACTIVE') {
    const hasBackup = await ensureAnotherActiveSuperAdminExists(userId);
    if (!hasBackup) {
      throw createHttpError(
        400,
        'Cannot deactivate the last active Super Admin user.',
        { code: 'LAST_SUPER_ADMIN' }
      );
    }
  }

  const now = new Date().toISOString();
  await docClient.send(
    new UpdateCommand({
      TableName: RBAC_TABLES.users,
      Key: { email: targetUser.email },
      UpdateExpression:
        'SET #status = :status, authorizationVersion = if_not_exists(authorizationVersion, :zero) + :one, updatedAt = :now',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':status': normalizedStatus,
        ':zero': 0,
        ':one': 1,
        ':now': now,
      },
    })
  );

  invalidateUserAccessCache(userId);

  await writeAuditLog({
    entityKey: `USER#${userId}`,
    action: 'USER_STATUS_UPDATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: { userId, email: targetUser.email, status: normalizedStatus },
  });

  return getUserById(userId);
}

export async function getUserOverridesAdmin(userId) {
  const targetUser = await getUserById(userId);
  if (!targetUser) {
    throw createHttpError(404, `User "${userId}" was not found.`);
  }
  const overrides = await getUserPermissionOverrides(userId);
  return { user: targetUser, overrides };
}

function buildDesiredOverridesMap({
  userId,
  overrides,
  catalogue,
  validActionSet,
  actorUserId,
  now,
}) {
  const desiredMap = new Map();

  for (const entry of overrides) {
    let menu = entry?.menuId ? catalogue.byId.get(entry.menuId) : null;
    if (!menu && entry?.menuKey) {
      menu = catalogue.byKey.get(String(entry.menuKey).trim());
    }
    if (!menu) {
      throw createHttpError(
        400,
        `Unknown menu reference in override (${entry?.menuId || entry?.menuKey}).`
      );
    }

    const code = String(entry?.permissionCode || '')
      .trim()
      .toLowerCase();
    if (!validActionSet.has(code)) {
      throw createHttpError(
        400,
        `Unknown permissionCode "${entry?.permissionCode}".`
      );
    }

    const effect = String(entry?.effect || 'DENY')
      .trim()
      .toUpperCase();
    if (effect !== 'DENY') {
      throw createHttpError(
        400,
        'User permission overrides currently support only explicit DENY exceptions.'
      );
    }

    const key = `${menu.menuId}#${code}`;
    desiredMap.set(key, {
      userId,
      menuPermissionKey: key,
      menuId: menu.menuId,
      menuKey: menu.menuKey,
      permissionCode: code,
      effect: 'DENY',
      updatedBy: actorUserId || 'system',
      updatedAt: now,
    });
  }

  return desiredMap;
}

export async function replaceUserOverridesAdmin(userId, overrides, actor) {
  const targetUser = await getUserById(userId);
  if (!targetUser) {
    throw createHttpError(404, `User "${userId}" was not found.`);
  }
  if (!Array.isArray(overrides)) {
    throw createHttpError(400, 'Field "overrides" must be an array.');
  }

  await assertSuperAdminEditable(
    userId,
    actor?.userId,
    'Only a Super Admin can configure permission overrides on a Super Admin account.'
  );

  const [catalogue, validActions, existing] = await Promise.all([
    getMenuCatalogue({ forceRefresh: true }),
    listPermissionActionsAdmin(),
    getUserPermissionOverrides(userId),
  ]);
  const validActionSet = new Set(validActions.map((a) => a.permissionCode));
  const now = new Date().toISOString();
  const desiredMap = buildDesiredOverridesMap({
    userId,
    overrides,
    catalogue,
    validActionSet,
    actorUserId: actor?.userId,
    now,
  });

  const existingMap = new Map(existing.map((o) => [o.menuPermissionKey, o]));
  const transactItems = [
    ...Array.from(desiredMap.values()).map((item) => ({
      Put: { TableName: RBAC_TABLES.userOverrides, Item: item },
    })),
    ...Array.from(existingMap.keys())
      .filter((key) => !desiredMap.has(key))
      .map((key) => ({
        Delete: {
          TableName: RBAC_TABLES.userOverrides,
          Key: { userId, menuPermissionKey: key },
        },
      })),
  ];

  if (transactItems.length > 0) {
    await runTransactWriteInChunks(transactItems);
  }

  await bumpUsersAuthorizationVersion([userId]);

  await writeAuditLog({
    entityKey: `USER#${userId}`,
    action: 'USER_OVERRIDES_UPDATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: {
      userId,
      email: targetUser.email,
      denyCount: desiredMap.size,
    },
  });

  return getUserOverridesAdmin(userId);
}
