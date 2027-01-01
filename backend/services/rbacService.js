import { randomUUID } from 'node:crypto';
import {
  BatchGetCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  docClient,
  RBAC_INDEXES,
  RBAC_TABLES,
} from '../config/dynamodb.js';
import { ROOT_PARENT_ID } from '../data/rbacSeedData.js';
import {
  queryAllPages,
  runTransactWriteInChunks,
  scanAllPages,
} from '../utils/dynamo.js';
import { getUserById } from './authService.js';

const MENU_CACHE_TTL_MS = 60 * 1000;
const ROLE_CACHE_TTL_MS = 60 * 1000;
const USER_ACCESS_CACHE_TTL_MS = 30 * 1000;
const ROLE_DISPLAY_PRIORITY = {
  'role-super-admin': 0,
  'role-admin': 1,
  'role-employee': 99,
};

let menuCatalogueCache = null;
let legacyOrderMigrationPromise = null;
const roleCache = new Map();
const rolePermissionsCache = new Map();
const userAccessCache = new Map();

export function invalidateMenuCache() {
  menuCatalogueCache = null;
  userAccessCache.clear();
}

export function invalidateRoleCache(roleId = null) {
  if (roleId) {
    roleCache.delete(roleId);
    rolePermissionsCache.delete(roleId);
  } else {
    roleCache.clear();
    rolePermissionsCache.clear();
  }
  userAccessCache.clear();
}

export function invalidateUserAccessCache(userId = null) {
  if (userId) {
    userAccessCache.delete(userId);
  } else {
    userAccessCache.clear();
  }
}

export function invalidateAllRbacCaches() {
  menuCatalogueCache = null;
  roleCache.clear();
  rolePermissionsCache.clear();
  userAccessCache.clear();
}

export function getMenuOrderForRoles(item, prioritizedRoleIds = []) {
  if (
    Array.isArray(prioritizedRoleIds) &&
    prioritizedRoleIds.length > 0 &&
    item?.roleSortOrders &&
    typeof item.roleSortOrders === 'object'
  ) {
    for (const roleId of prioritizedRoleIds) {
      const val = item.roleSortOrders[roleId];
      if (
        val !== undefined &&
        val !== null &&
        String(val).trim() !== '' &&
        Number.isFinite(Number(val))
      ) {
        return Number(val);
      }
    }
  }
  return Number(item?.sortOrder ?? 0);
}

/** Sort menu items deterministically by role/global sortOrder ascending, then name. */
export function sortMenus(items, prioritizedRoleIds = []) {
  return [...items].sort(
    (a, b) =>
      getMenuOrderForRoles(a, prioritizedRoleIds) -
        getMenuOrderForRoles(b, prioritizedRoleIds) ||
      Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0) ||
      String(a.name || '').localeCompare(String(b.name || ''))
  );
}

/** Group menu items by normalized `parentId`. */
export function groupMenusByParent(items) {
  const byParent = new Map();
  for (const item of items) {
    const pid = item.parentId || ROOT_PARENT_ID;
    if (!byParent.has(pid)) {
      byParent.set(pid, []);
    }
    byParent.get(pid).push(item);
  }
  return byParent;
}

/** Compute all menuIds visible to a role (direct `view` grant or authorized descendant). */
export function computeRoleVisibleMenuIds(items, roleGrants) {
  const directViewIds = new Set(
    (roleGrants || [])
      .filter(
        (g) => (g.effect || 'ALLOW') === 'ALLOW' && g.permissionCode === 'view'
      )
      .map((g) => g.menuId)
  );
  const childrenByParent = groupMenusByParent(items);
  const visibleIds = new Set();
  const visiting = new Set();

  function checkVisible(menuId) {
    if (visibleIds.has(menuId)) return true;
    if (visiting.has(menuId)) return false;
    visiting.add(menuId);

    let visible = directViewIds.has(menuId);
    for (const child of childrenByParent.get(menuId) || []) {
      if (checkVisible(child.menuId)) {
        visible = true;
      }
    }
    visiting.delete(menuId);
    if (visible) {
      visibleIds.add(menuId);
    }
    return visible;
  }

  for (const item of items) {
    checkVisible(item.menuId);
  }
  return visibleIds;
}

async function migrateLegacyMenuOrders(rawItems) {
  if (rawItems.length === 0) return rawItems;

  const now = new Date().toISOString();
  const working = rawItems.map((m) => ({
    ...m,
    roleSortOrders: { ...(m.roleSortOrders || {}) },
  }));
  const byParent = groupMenusByParent(working);

  for (const siblings of byParent.values()) {
    sortMenus(siblings).forEach((item, idx) => {
      item.sortOrder = idx + 1;
      item.orderScheme = 'v2';
    });
  }

  try {
    const roles = await listAllRoles();
    const grantsPerRole = await Promise.all(
      roles.map((r) => getRolePermissions(r.roleId, { forceRefresh: true }))
    );

    roles.forEach((role, roleIdx) => {
      const visibleIds = computeRoleVisibleMenuIds(working, grantsPerRole[roleIdx]);
      for (const siblings of byParent.values()) {
        const visibleSiblings = sortMenus(
          siblings.filter((item) => visibleIds.has(item.menuId)),
          [role.roleId]
        );
        visibleSiblings.forEach((item, idx) => {
          item.roleSortOrders[role.roleId] = idx + 1;
        });
        for (const item of siblings) {
          if (!visibleIds.has(item.menuId)) {
            delete item.roleSortOrders[role.roleId];
          }
        }
      }
    });

    const txItems = working.map((item) => ({
      Update: {
        TableName: RBAC_TABLES.menus,
        Key: { menuId: item.menuId },
        UpdateExpression:
          'SET sortOrder = :sortOrder, roleSortOrders = :roleSortOrders, orderScheme = :orderScheme, updatedAt = :updatedAt',
        ExpressionAttributeValues: {
          ':sortOrder': item.sortOrder,
          ':roleSortOrders': item.roleSortOrders,
          ':orderScheme': 'v2',
          ':updatedAt': now,
        },
      },
    }));

    await runTransactWriteInChunks(txItems);
  } catch (err) {
    console.warn('Warning: could not persist menu order migration:', err.message);
  }

  return working;
}

/** Verify a menu and all ancestors up to ROOT are active without cycles. */
export function isMenuEffectivelyActive(menu, byId) {
  const visited = new Set();
  let current = menu;

  while (current) {
    if (current.isActive === false) return false;
    const parentId = current.parentId || ROOT_PARENT_ID;
    if (parentId === ROOT_PARENT_ID) return true;
    if (visited.has(current.menuId)) return false;
    visited.add(current.menuId);

    const parent = byId.get(parentId);
    if (!parent) return false;
    current = parent;
  }

  return true;
}

/**
 * Load all menus from `RbacMenus` using a strongly consistent scan
 * and cache the catalogue for MENU_CACHE_TTL_MS.
 */
export async function getMenuCatalogue({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (
    !forceRefresh &&
    menuCatalogueCache &&
    menuCatalogueCache.expiresAt > now
  ) {
    return menuCatalogueCache;
  }

  const rawItems = await scanAllPages({
    TableName: RBAC_TABLES.menus,
    ConsistentRead: true,
  });

  const seenIds = new Set();
  let collected = [];
  for (const item of rawItems) {
    if (seenIds.has(item.menuId)) continue;
    seenIds.add(item.menuId);
    collected.push({
      ...item,
      parentId: item.parentId || ROOT_PARENT_ID,
      sortOrder: Number(item.sortOrder ?? 0),
      roleSortOrders:
        item.roleSortOrders && typeof item.roleSortOrders === 'object'
          ? item.roleSortOrders
          : {},
    });
  }

  if (collected.some((item) => item.orderScheme !== 'v2')) {
    if (!legacyOrderMigrationPromise) {
      legacyOrderMigrationPromise = migrateLegacyMenuOrders(collected).finally(
        () => {
          legacyOrderMigrationPromise = null;
        }
      );
    }
    collected = await legacyOrderMigrationPromise;
  }

  const items = sortMenus(collected);
  const byId = new Map(items.map((m) => [m.menuId, m]));
  const byKey = new Map(items.map((m) => [m.menuKey, m]));
  const activeIds = new Set(
    items.filter((m) => isMenuEffectivelyActive(m, byId)).map((m) => m.menuId)
  );

  menuCatalogueCache = {
    expiresAt: now + MENU_CACHE_TTL_MS,
    items,
    byId,
    byKey,
    activeIds,
  };

  return menuCatalogueCache;
}

export async function getMenuById(menuId) {
  if (!menuId) return null;
  const catalogue = await getMenuCatalogue();
  const cached = catalogue.byId.get(menuId);
  if (cached) return cached;

  const res = await docClient.send(
    new GetCommand({
      TableName: RBAC_TABLES.menus,
      Key: { menuId: String(menuId) },
    })
  );
  return res.Item ?? null;
}

export async function getMenuByKey(menuKey) {
  if (!menuKey) return null;
  const normalizedKey = String(menuKey).trim();
  const catalogue = await getMenuCatalogue();
  const cached = catalogue.byKey.get(normalizedKey);
  if (cached) return cached;

  const items = await queryAllPages({
    TableName: RBAC_TABLES.menus,
    IndexName: RBAC_INDEXES.menusByKey,
    KeyConditionExpression: 'menuKey = :menuKey',
    ExpressionAttributeValues: { ':menuKey': normalizedKey },
    Limit: 1,
  });
  return items[0] ?? null;
}

/** Batch-fetch role definitions by roleIds using cache + BatchGetCommand. */
async function getRolesByIds(roleIds) {
  const uniqueIds = [...new Set(roleIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();

  const now = Date.now();
  const result = new Map();
  const missingIds = [];

  for (const roleId of uniqueIds) {
    const cached = roleCache.get(roleId);
    if (cached && cached.expiresAt > now) {
      if (cached.role) result.set(roleId, cached.role);
    } else {
      missingIds.push(roleId);
    }
  }

  for (let i = 0; i < missingIds.length; i += 100) {
    let pendingKeys = missingIds.slice(i, i + 100).map((roleId) => ({ roleId }));
    let attempt = 0;

    while (pendingKeys.length > 0) {
      const response = await docClient.send(
        new BatchGetCommand({
          RequestItems: {
            [RBAC_TABLES.roles]: { Keys: pendingKeys },
          },
        })
      );

      const items = response.Responses?.[RBAC_TABLES.roles] || [];
      const foundIds = new Set();
      for (const role of items) {
        foundIds.add(role.roleId);
        result.set(role.roleId, role);
        roleCache.set(role.roleId, {
          expiresAt: now + ROLE_CACHE_TTL_MS,
          role,
        });
      }

      const unprocessed =
        response.UnprocessedKeys?.[RBAC_TABLES.roles]?.Keys || [];
      if (unprocessed.length === 0) {
        for (const requested of pendingKeys) {
          if (!foundIds.has(requested.roleId) && !result.has(requested.roleId)) {
            roleCache.set(requested.roleId, {
              expiresAt: now + ROLE_CACHE_TTL_MS,
              role: null,
            });
          }
        }
        break;
      }

      attempt += 1;
      if (attempt > 5) break;
      await new Promise((r) => setTimeout(r, 50 * 2 ** attempt));
      pendingKeys = unprocessed;
    }
  }

  return result;
}

/** Query all role-permission grants for a single roleId (cached). */
export async function getRolePermissions(roleId, { forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh) {
    const cached = rolePermissionsCache.get(roleId);
    if (cached && cached.expiresAt > now) {
      return cached.items;
    }
  }

  const items = await queryAllPages({
    TableName: RBAC_TABLES.rolePermissions,
    KeyConditionExpression: 'roleId = :roleId',
    ExpressionAttributeValues: { ':roleId': roleId },
  });

  rolePermissionsCache.set(roleId, {
    expiresAt: now + ROLE_CACHE_TTL_MS,
    items,
  });

  return items;
}

/** Query user role assignments for a userId. */
export async function getUserRoleAssignments(userId) {
  if (!userId) return [];
  return queryAllPages({
    TableName: RBAC_TABLES.userRoles,
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: { ':userId': String(userId) },
  });
}

/** Query user-level permission overrides for a userId. */
export async function getUserPermissionOverrides(userId) {
  if (!userId) return [];
  return queryAllPages({
    TableName: RBAC_TABLES.userOverrides,
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: { ':userId': String(userId) },
  });
}

/** Bump a user's authorizationVersion in DynamoDB and evict their cache entry. */
export async function bumpUsersAuthorizationVersion(userIds = []) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  const now = new Date().toISOString();

  for (const userId of uniqueIds) {
    invalidateUserAccessCache(userId);
    const user = await getUserById(userId);
    if (!user?.email) continue;

    await docClient.send(
      new UpdateCommand({
        TableName: RBAC_TABLES.users,
        Key: { email: user.email },
        UpdateExpression:
          'SET authorizationVersion = if_not_exists(authorizationVersion, :zero) + :one, updatedAt = :now',
        ExpressionAttributeValues: {
          ':zero': 0,
          ':one': 1,
          ':now': now,
        },
      })
    );
  }
}

/** Write an immutable audit entry into RbacAuditLogs. */
export async function writeAuditLog({
  entityKey,
  action,
  actorUserId = 'system',
  actorEmail = null,
  details = {},
}) {
  const iso = new Date().toISOString();
  const item = {
    entityKey,
    createdAt: `${iso}#${randomUUID().slice(0, 8)}`,
    timestamp: iso,
    logScope: 'ALL',
    actorUserId: actorUserId || 'system',
    ...(actorEmail ? { actorEmail } : {}),
    action,
    details,
  };

  await docClient.send(
    new PutCommand({
      TableName: RBAC_TABLES.auditLogs,
      Item: item,
    })
  );

  return item;
}

/** Query audit logs by entityKey, actorUserId, or globally newest-first. */
export async function listAuditLogs({
  entityKey = null,
  actorUserId = null,
  limit = 100,
} = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 250);

  if (entityKey) {
    const res = await docClient.send(
      new QueryCommand({
        TableName: RBAC_TABLES.auditLogs,
        KeyConditionExpression: 'entityKey = :entityKey',
        ExpressionAttributeValues: { ':entityKey': String(entityKey) },
        ScanIndexForward: false,
        Limit: safeLimit,
      })
    );
    return res.Items || [];
  }

  if (actorUserId) {
    const res = await docClient.send(
      new QueryCommand({
        TableName: RBAC_TABLES.auditLogs,
        IndexName: RBAC_INDEXES.auditLogsByActor,
        KeyConditionExpression: 'actorUserId = :actorUserId',
        ExpressionAttributeValues: { ':actorUserId': String(actorUserId) },
        ScanIndexForward: false,
        Limit: safeLimit,
      })
    );
    return res.Items || [];
  }

  const res = await docClient.send(
    new QueryCommand({
      TableName: RBAC_TABLES.auditLogs,
      IndexName: RBAC_INDEXES.auditLogsGlobal,
      KeyConditionExpression: 'logScope = :logScope',
      ExpressionAttributeValues: { ':logScope': 'ALL' },
      ScanIndexForward: false,
      Limit: safeLimit,
    })
  );
  return res.Items || [];
}

/** List all roles from RbacRoles (admin / internal use). */
export async function listAllRoles() {
  const items = await scanAllPages({ TableName: RBAC_TABLES.roles });
  return items.sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''))
  );
}

function mergeRoleAllowGrants(roleGrantLists) {
  const grantedByMenuId = new Map();
  for (const grants of roleGrantLists) {
    for (const grant of grants) {
      if ((grant.effect || 'ALLOW') !== 'ALLOW') continue;
      if (!grant.menuId || !grant.permissionCode) continue;
      if (!grantedByMenuId.has(grant.menuId)) {
        grantedByMenuId.set(grant.menuId, new Set());
      }
      grantedByMenuId.get(grant.menuId).add(grant.permissionCode);
    }
  }
  return grantedByMenuId;
}

function applyUserDenyOverrides(grantedByMenuId, overrides, catalogue) {
  for (const override of overrides) {
    if (override.effect !== 'DENY') continue;
    let targetMenuId = override.menuId;
    let targetPermission = override.permissionCode;

    if ((!targetMenuId || !targetPermission) && override.menuPermissionKey) {
      const [idPart, permPart] = String(override.menuPermissionKey).split('#');
      targetMenuId = targetMenuId || idPart;
      targetPermission = targetPermission || permPart;
    }

    if (!targetMenuId && override.menuKey) {
      targetMenuId = catalogue.byKey.get(override.menuKey)?.menuId;
    }

    if (targetMenuId && targetPermission && grantedByMenuId.has(targetMenuId)) {
      grantedByMenuId.get(targetMenuId).delete(targetPermission);
    }
  }
}

function buildEffectivePermissionMaps(grantedByMenuId, catalogue) {
  const permissionsByMenuId = {};
  const permissionsByMenuKey = {};

  for (const [menuId, permSet] of grantedByMenuId.entries()) {
    if (!catalogue.activeIds.has(menuId) || permSet.size === 0) continue;
    const menu = catalogue.byId.get(menuId);
    if (!menu) continue;

    const sortedPerms = [...permSet].sort();
    permissionsByMenuId[menuId] = sortedPerms;
    permissionsByMenuKey[menu.menuKey] = sortedPerms;
  }

  return { permissionsByMenuId, permissionsByMenuKey };
}

/**
 * Evaluate a user's effective RBAC access:
 * 1. User must exist and have status === 'ACTIVE'.
 * 2. Cached entry must match user's current authorizationVersion.
 * 3. Merge ALLOW grants across all active assigned roles.
 * 4. Apply explicit user-level DENY overrides (DENY always wins).
 * 5. Restrict results to effectively active menus only.
 */
export async function getUserEffectiveAccess(
  userId,
  { forceRefresh = false } = {}
) {
  if (!userId) {
    return {
      authenticated: false,
      active: false,
      user: null,
      roles: [],
      permissionsByMenuId: {},
      permissionsByMenuKey: {},
    };
  }

  const user = await getUserById(userId);
  if (!user || (user.status || 'ACTIVE') !== 'ACTIVE') {
    invalidateUserAccessCache(userId);
    return {
      authenticated: Boolean(user),
      active: false,
      user,
      roles: [],
      permissionsByMenuId: {},
      permissionsByMenuKey: {},
    };
  }

  const now = Date.now();
  const cached = userAccessCache.get(userId);
  if (
    !forceRefresh &&
    cached &&
    cached.expiresAt > now &&
    cached.authorizationVersion === user.authorizationVersion
  ) {
    return cached.access;
  }

  const [catalogue, assignments, overrides] = await Promise.all([
    getMenuCatalogue({ forceRefresh }),
    getUserRoleAssignments(userId),
    getUserPermissionOverrides(userId),
  ]);

  const activeRoleIds = assignments
    .filter((a) => (a.status || 'ACTIVE') === 'ACTIVE')
    .map((a) => a.roleId);

  const rolesMap = await getRolesByIds(activeRoleIds);
  const activeRoles = activeRoleIds
    .map((roleId) => rolesMap.get(roleId))
    .filter((role) => role && (role.status || 'ACTIVE') === 'ACTIVE');

  const roleGrantLists = await Promise.all(
    activeRoles.map((role) => getRolePermissions(role.roleId, { forceRefresh }))
  );

  const grantedByMenuId = mergeRoleAllowGrants(roleGrantLists);
  applyUserDenyOverrides(grantedByMenuId, overrides, catalogue);
  const { permissionsByMenuId, permissionsByMenuKey } =
    buildEffectivePermissionMaps(grantedByMenuId, catalogue);

  const access = {
    authenticated: true,
    active: true,
    user,
    roles: activeRoles.map((r) => ({
      roleId: r.roleId,
      name: r.name,
      description: r.description,
      isSystem: Boolean(r.isSystem),
    })),
    permissionsByMenuId,
    permissionsByMenuKey,
  };

  userAccessCache.set(userId, {
    expiresAt: now + USER_ACCESS_CACHE_TTL_MS,
    authorizationVersion: user.authorizationVersion,
    access,
  });

  return access;
}

/** Check whether an authenticated user has `permissionCode` on `menuKey`. */
export async function hasPermission({ userId, menuKey, permissionCode }) {
  if (!userId || !menuKey || !permissionCode) return false;

  const access = await getUserEffectiveAccess(userId);
  if (!access.active) return false;

  const perms = access.permissionsByMenuKey[String(menuKey).trim()];
  if (!Array.isArray(perms)) return false;

  return perms.includes(String(permissionCode).trim());
}

/** Check whether a user satisfies at least one `{ menuKey, permissionCode }` pair. */
export async function hasAnyPermission(userId, checks = []) {
  if (!userId || !Array.isArray(checks) || checks.length === 0) return false;
  const access = await getUserEffectiveAccess(userId);
  if (!access.active) return false;

  return checks.some(({ menuKey, permissionCode }) => {
    const perms = access.permissionsByMenuKey[String(menuKey).trim()];
    return Array.isArray(perms) && perms.includes(String(permissionCode).trim());
  });
}

/**
 * Build the authorized nested menu tree for the current user.
 * A menu appears if it is effectively active AND either:
 *   - the user holds `view` permission on that menu, OR
 *   - at least one active descendant submenu is authorized (parent acts as container).
 */
export async function buildAuthorizedMenuTree(userId) {
  const [access, catalogue] = await Promise.all([
    getUserEffectiveAccess(userId),
    getMenuCatalogue(),
  ]);

  if (!access.active) {
    return {
      user: access.user,
      roles: [],
      menus: [],
      permissionsByMenuKey: {},
    };
  }

  const prioritizedRoleIds = [...access.roles]
    .sort(
      (a, b) =>
        (ROLE_DISPLAY_PRIORITY[a.roleId] ?? 50) -
          (ROLE_DISPLAY_PRIORITY[b.roleId] ?? 50) ||
        String(a.name || '').localeCompare(String(b.name || ''))
    )
    .map((r) => r.roleId);

  const activeItems = catalogue.items.filter((m) =>
    catalogue.activeIds.has(m.menuId)
  );
  const childrenByParent = groupMenusByParent(activeItems);

  function buildAuthorizedNodes(parentId, visited) {
    const candidates = sortMenus(
      childrenByParent.get(parentId) || [],
      prioritizedRoleIds
    );
    const nodes = [];

    for (const item of candidates) {
      if (visited.has(item.menuId)) continue;
      const nextVisited = new Set(visited);
      nextVisited.add(item.menuId);

      const perms = access.permissionsByMenuId[item.menuId] || [];
      const hasView = perms.includes('view');
      const authorizedChildren = buildAuthorizedNodes(item.menuId, nextVisited);

      if (!hasView && authorizedChildren.length === 0) {
        continue;
      }

      nodes.push({
        menuId: item.menuId,
        parentId: item.parentId,
        menuKey: item.menuKey,
        name: item.name,
        route: item.route,
        icon: item.icon || 'circle',
        sortOrder: getMenuOrderForRoles(item, prioritizedRoleIds),
        globalSortOrder: Number(item.sortOrder ?? 0),
        roleSortOrders: item.roleSortOrders || {},
        permissions: perms,
        hasDirectAccess: hasView,
        children: authorizedChildren,
      });
    }

    return nodes;
  }

  return {
    user: {
      userId: access.user.userId,
      name: access.user.name,
      email: access.user.email,
      status: access.user.status,
      authorizationVersion: access.user.authorizationVersion,
    },
    roles: access.roles,
    menus: buildAuthorizedNodes(ROOT_PARENT_ID, new Set()),
    permissionsByMenuKey: access.permissionsByMenuKey,
  };
}
