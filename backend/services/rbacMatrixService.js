import { RBAC_TABLES } from '../config/dynamodb.js';
import { runTransactWriteInChunks } from '../utils/dynamo.js';
import { createHttpError } from '../utils/httpError.js';
import { resequenceOrdersForSingleRole } from './rbacMenuService.js';
import {
  getAssignedUserIdsForRole,
  getRoleByIdRaw,
  isCallerSuperAdmin,
  listPermissionActionsAdmin,
  SUPER_ADMIN_ROLE_ID,
} from './rbacRoleService.js';
import {
  bumpUsersAuthorizationVersion,
  getMenuCatalogue,
  getRolePermissions,
  getUserEffectiveAccess,
  invalidateAllRbacCaches,
  invalidateRoleCache,
  writeAuditLog,
} from './rbacService.js';

const SUPER_ADMIN_PROTECTED_GRANTS = [
  ['administration.users', 'view'],
  ['administration.users', 'edit'],
  ['administration.roles', 'view'],
  ['administration.roles', 'edit'],
  ['administration.menus', 'view'],
  ['administration.menus', 'edit'],
  ['administration.permissions', 'view'],
  ['administration.permissions', 'edit'],
  ['administration.audit-logs', 'view'],
];

function parsePermissionPairs(payload, catalogue) {
  const pairs = [];

  if (
    payload?.matrix &&
    typeof payload.matrix === 'object' &&
    !Array.isArray(payload.matrix)
  ) {
    for (const [menuId, codes] of Object.entries(payload.matrix)) {
      if (!Array.isArray(codes)) {
        throw createHttpError(
          400,
          `Matrix entry for "${menuId}" must be an array of permission codes.`
        );
      }
      for (const code of codes) {
        pairs.push({ menuId, permissionCode: code });
      }
    }
    return pairs;
  }

  if (Array.isArray(payload?.permissions)) {
    for (const entry of payload.permissions) {
      let targetMenuId = entry?.menuId;
      if (!targetMenuId && entry?.menuKey) {
        targetMenuId = catalogue.byKey.get(String(entry.menuKey).trim())?.menuId;
      }
      pairs.push({
        menuId: targetMenuId,
        permissionCode: entry?.permissionCode,
      });
    }
    return pairs;
  }

  throw createHttpError(
    400,
    'Provide either "matrix" ({ [menuId]: string[] }) or "permissions" ([{ menuId, permissionCode }]).'
  );
}

function buildDesiredGrantsMap({
  roleId,
  pairs,
  catalogue,
  validActionSet,
  callerIsSuper,
  callerAccess,
  actorUserId,
  now,
}) {
  const desiredMap = new Map();

  for (const pair of pairs) {
    const menu = catalogue.byId.get(String(pair.menuId || ''));
    if (!menu) {
      throw createHttpError(
        400,
        `Unknown menuId "${pair.menuId}" in permission payload.`
      );
    }

    const code = String(pair.permissionCode || '')
      .trim()
      .toLowerCase();
    if (!validActionSet.has(code)) {
      throw createHttpError(
        400,
        `Unknown permission code "${pair.permissionCode}".`
      );
    }

    if (!callerIsSuper) {
      const callerMenuPerms = callerAccess?.permissionsByMenuId?.[menu.menuId] || [];
      if (!callerMenuPerms.includes(code)) {
        throw createHttpError(
          403,
          `You cannot grant "${menu.menuKey}:${code}" because your own account lacks this permission.`,
          { code: 'ESCALATION_BLOCKED' }
        );
      }
    }

    const key = `${menu.menuId}#${code}`;
    desiredMap.set(key, {
      roleId,
      menuPermissionKey: key,
      menuId: menu.menuId,
      menuKey: menu.menuKey,
      permissionCode: code,
      effect: 'ALLOW',
      updatedBy: actorUserId || 'system',
      updatedAt: now,
    });
  }

  return desiredMap;
}

function assertSuperAdminLockoutSafe(roleId, desiredMap, catalogue) {
  if (roleId !== SUPER_ADMIN_ROLE_ID) return;

  for (const [reqMenuKey, reqAction] of SUPER_ADMIN_PROTECTED_GRANTS) {
    const menu = catalogue.byKey.get(reqMenuKey);
    if (menu && !desiredMap.has(`${menu.menuId}#${reqAction}`)) {
      throw createHttpError(
        400,
        `Super Admin role must retain "${reqMenuKey}:${reqAction}" to avoid system lockout.`,
        { code: 'LOCKOUT_PREVENTED' }
      );
    }
  }
}

export async function getRolePermissionsMatrixAdmin(roleId) {
  const role = await getRoleByIdRaw(roleId);
  if (!role) {
    throw createHttpError(404, `Role "${roleId}" was not found.`);
  }

  const items = await getRolePermissions(roleId, { forceRefresh: true });
  const matrix = {};

  for (const item of items) {
    if ((item.effect || 'ALLOW') !== 'ALLOW') continue;
    if (!matrix[item.menuId]) {
      matrix[item.menuId] = [];
    }
    matrix[item.menuId].push(item.permissionCode);
  }

  for (const menuId of Object.keys(matrix)) {
    matrix[menuId].sort();
  }

  return { role, items, matrix };
}

export async function replaceRolePermissionsAdmin(roleId, payload, actor) {
  const role = await getRoleByIdRaw(roleId);
  if (!role) {
    throw createHttpError(404, `Role "${roleId}" was not found.`);
  }

  const callerIsSuper = await isCallerSuperAdmin(actor?.userId);
  if (roleId === SUPER_ADMIN_ROLE_ID && !callerIsSuper) {
    throw createHttpError(
      403,
      'Only a Super Admin can modify Super Admin role permissions.',
      { code: 'FORBIDDEN_ROLE_EDIT' }
    );
  }

  const [catalogue, validActions] = await Promise.all([
    getMenuCatalogue({ forceRefresh: true }),
    listPermissionActionsAdmin(),
  ]);
  const validActionSet = new Set(validActions.map((a) => a.permissionCode));
  const pairs = parsePermissionPairs(payload, catalogue);
  const callerAccess = callerIsSuper
    ? null
    : await getUserEffectiveAccess(actor?.userId);

  const now = new Date().toISOString();
  const desiredMap = buildDesiredGrantsMap({
    roleId,
    pairs,
    catalogue,
    validActionSet,
    callerIsSuper,
    callerAccess,
    actorUserId: actor?.userId,
    now,
  });

  assertSuperAdminLockoutSafe(roleId, desiredMap, catalogue);

  const existingItems = await getRolePermissions(roleId, { forceRefresh: true });
  const existingMap = new Map(
    existingItems.map((item) => [item.menuPermissionKey, item])
  );

  const transactItems = [];
  let addedCount = 0;
  let removedCount = 0;

  for (const [key, item] of desiredMap.entries()) {
    if (!existingMap.has(key)) {
      transactItems.push({ Put: { TableName: RBAC_TABLES.rolePermissions, Item: item } });
      addedCount += 1;
    }
  }

  for (const key of existingMap.keys()) {
    if (!desiredMap.has(key)) {
      transactItems.push({
        Delete: {
          TableName: RBAC_TABLES.rolePermissions,
          Key: { roleId, menuPermissionKey: key },
        },
      });
      removedCount += 1;
    }
  }

  if (transactItems.length > 0) {
    await runTransactWriteInChunks(transactItems);
  }

  invalidateRoleCache(roleId);
  await resequenceOrdersForSingleRole(roleId, now);
  invalidateAllRbacCaches();

  const affectedUsers = await getAssignedUserIdsForRole(roleId);
  await bumpUsersAuthorizationVersion(affectedUsers);

  await writeAuditLog({
    entityKey: `ROLE#${roleId}`,
    action: 'ROLE_PERMISSIONS_UPDATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: {
      roleId,
      roleName: role.name,
      totalGrants: desiredMap.size,
      addedCount,
      removedCount,
    },
  });

  return getRolePermissionsMatrixAdmin(roleId);
}
