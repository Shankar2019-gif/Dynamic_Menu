import { randomUUID } from 'node:crypto';
import { PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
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
import { createHttpError } from '../utils/httpError.js';
import { normalizeRoutePath, normalizeSlug } from '../utils/validation.js';
import { getRoleByIdRaw, SUPER_ADMIN_ROLE_ID } from './rbacRoleService.js';
import {
  computeRoleVisibleMenuIds,
  getMenuById,
  getMenuByKey,
  getMenuCatalogue,
  getRolePermissions,
  groupMenusByParent,
  invalidateAllRbacCaches,
  listAllRoles,
  sortMenus,
  writeAuditLog,
} from './rbacService.js';

const SUPER_ADMIN_DEFAULT_MENU_ACTIONS = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'reject',
  'export',
  'print',
];

const PROTECTED_MENU_KEYS = new Set([
  'dashboard',
  'administration',
  'administration.users',
  'administration.roles',
  'administration.menus',
  'administration.permissions',
  'administration.audit-logs',
]);

async function validateParentMenuId(parentId, currentMenuId = null) {
  const normalized =
    parentId === undefined || parentId === null || String(parentId).trim() === ''
      ? ROOT_PARENT_ID
      : String(parentId).trim();

  if (normalized === ROOT_PARENT_ID) {
    return ROOT_PARENT_ID;
  }
  if (currentMenuId && normalized === currentMenuId) {
    throw createHttpError(400, 'A menu item cannot be its own parent.');
  }

  const visited = new Set(currentMenuId ? [currentMenuId] : []);
  let cursorId = normalized;

  while (cursorId && cursorId !== ROOT_PARENT_ID) {
    if (visited.has(cursorId)) {
      throw createHttpError(
        400,
        'Invalid parent assignment: circular menu hierarchy is not allowed.'
      );
    }
    visited.add(cursorId);

    const parentMenu = await getMenuById(cursorId);
    if (!parentMenu) {
      throw createHttpError(400, `Parent menu "${normalized}" was not found.`);
    }
    cursorId = parentMenu.parentId || ROOT_PARENT_ID;
  }

  return normalized;
}

function getSiblingMenus(items, parentId, excludedMenuId = null) {
  const normalizedParent = parentId || ROOT_PARENT_ID;
  return sortMenus(
    items.filter(
      (m) =>
        (m.parentId || ROOT_PARENT_ID) === normalizedParent &&
        m.menuId !== excludedMenuId
    )
  );
}

function getNextSiblingSortOrder(siblings) {
  if (!siblings.length) return 1;
  return Math.max(...siblings.map((m) => Number(m.sortOrder ?? 0))) + 1;
}

function parseMenuSortOrder(rawValue, fieldName = 'sortOrder') {
  if (
    rawValue === null ||
    typeof rawValue === 'boolean' ||
    String(rawValue).trim() === '' ||
    !Number.isFinite(Number(rawValue))
  ) {
    throw createHttpError(400, `Field "${fieldName}" must be a valid number.`);
  }
  const num = Math.trunc(Number(rawValue));
  if (num < 1) {
    throw createHttpError(
      400,
      `Field "${fieldName}" must be a positive number (1 or greater).`
    );
  }
  return num;
}

function parseRoleSortOrders(rawMap) {
  if (rawMap === undefined) return undefined;
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
    throw createHttpError(
      400,
      'Field "roleSortOrders" must be an object mapping roleId to a positive number.'
    );
  }
  const parsed = {};
  for (const [roleId, val] of Object.entries(rawMap)) {
    const cleanRoleId = String(roleId || '').trim();
    if (!cleanRoleId) continue;
    parsed[cleanRoleId] =
      val === undefined || val === null || String(val).trim() === ''
        ? null
        : parseMenuSortOrder(val, `roleSortOrders.${cleanRoleId}`);
  }
  return parsed;
}

function spliceAtPosition(sortedSiblings, targetItem, desiredPos) {
  const list = [...sortedSiblings];
  if (!targetItem) return list;
  const index = Math.max(0, Math.min(desiredPos - 1, list.length));
  list.splice(index, 0, targetItem);
  return list;
}

function roleOrdersDiffer(a = {}, b = {}) {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return true;
  return keysA.some((k) => Number(a[k]) !== Number(b[k]));
}

function computeRoleSiblingOrder({
  roleId,
  otherSiblings,
  visibleIds,
  targetMenu,
  targetRoleOrders,
  desiredGlobalOrder,
  removeFromUnlistedRoles,
  autoGrantSuperAdmin,
  isCreate,
  isDelete,
  nextStateByMenuId,
  targetNextRoleOrders,
}) {
  const roleSiblings = sortMenus(
    otherSiblings.filter((m) => visibleIds.has(m.menuId)),
    [roleId]
  );

  let includeTarget = false;
  let desiredRolePos = roleSiblings.length + 1;

  if (!isDelete && targetMenu) {
    const hasExplicitRoleOrder =
      targetRoleOrders &&
      Object.prototype.hasOwnProperty.call(targetRoleOrders, roleId);

    if (hasExplicitRoleOrder) {
      includeTarget = true;
      desiredRolePos =
        targetRoleOrders[roleId] ?? desiredGlobalOrder ?? roleSiblings.length + 1;
    } else if (targetRoleOrders && removeFromUnlistedRoles) {
      includeTarget = false;
    } else if (
      visibleIds.has(targetMenu.menuId) ||
      (isCreate && roleId === SUPER_ADMIN_ROLE_ID && autoGrantSuperAdmin)
    ) {
      includeTarget = true;
      const existingOrder = Number(targetMenu.roleSortOrders?.[roleId]);
      desiredRolePos =
        desiredGlobalOrder ??
        (Number.isFinite(existingOrder) ? existingOrder : roleSiblings.length + 1);
    }
  }

  const orderedForRole = includeTarget
    ? spliceAtPosition(roleSiblings, targetMenu, desiredRolePos)
    : roleSiblings;

  orderedForRole.forEach((item, idx) => {
    const pos = idx + 1;
    if (targetMenu && item.menuId === targetMenu.menuId) {
      targetNextRoleOrders[roleId] = pos;
    } else {
      nextStateByMenuId.get(item.menuId).roleSortOrders[roleId] = pos;
    }
  });

  if (targetMenu && !includeTarget) {
    delete targetNextRoleOrders[roleId];
  }
}

function buildSiblingOrderTransactions(otherSiblings, nextStateByMenuId, now) {
  const txUpdates = [];
  for (const sibling of otherSiblings) {
    const next = nextStateByMenuId.get(sibling.menuId);
    const prevOrder = Number(sibling.sortOrder ?? 0);
    const prevRoles = sibling.roleSortOrders || {};

    if (
      next.sortOrder !== prevOrder ||
      roleOrdersDiffer(next.roleSortOrders, prevRoles) ||
      sibling.orderScheme !== 'v2'
    ) {
      txUpdates.push({
        Update: {
          TableName: RBAC_TABLES.menus,
          Key: { menuId: sibling.menuId },
          UpdateExpression:
            'SET sortOrder = :sortOrder, roleSortOrders = :roleSortOrders, orderScheme = :orderScheme, updatedAt = :updatedAt',
          ExpressionAttributeValues: {
            ':sortOrder': next.sortOrder,
            ':roleSortOrders': next.roleSortOrders,
            ':orderScheme': 'v2',
            ':updatedAt': now,
          },
        },
      });
    }
  }
  return txUpdates;
}

async function syncParentSiblingOrders({
  catalogueItems,
  parentId,
  targetMenu = null,
  desiredGlobalOrder = undefined,
  targetRoleOrders = undefined,
  removeFromUnlistedRoles = false,
  autoGrantSuperAdmin = false,
  isCreate = false,
  isDelete = false,
  now,
}) {
  const otherSiblings = getSiblingMenus(
    catalogueItems,
    parentId,
    targetMenu?.menuId || null
  );
  const allRoles = await listAllRoles();
  const grantsPerRole = await Promise.all(
    allRoles.map((r) => getRolePermissions(r.roleId, { forceRefresh: true }))
  );

  const nextStateByMenuId = new Map(
    otherSiblings.map((sibling) => [
      sibling.menuId,
      {
        sortOrder: Number(sibling.sortOrder ?? 0),
        roleSortOrders: { ...(sibling.roleSortOrders || {}) },
      },
    ])
  );

  let targetNextSortOrder = targetMenu ? Number(targetMenu.sortOrder ?? 1) : 1;
  const targetNextRoleOrders = targetMenu
    ? { ...(targetMenu.roleSortOrders || {}) }
    : {};

  if (isDelete) {
    otherSiblings.forEach((sib, idx) => {
      nextStateByMenuId.get(sib.menuId).sortOrder = idx + 1;
    });
  } else if (desiredGlobalOrder !== undefined && targetMenu) {
    const orderedGlobal = spliceAtPosition(
      otherSiblings,
      targetMenu,
      desiredGlobalOrder
    );
    orderedGlobal.forEach((item, idx) => {
      const pos = idx + 1;
      if (item.menuId === targetMenu.menuId) {
        targetNextSortOrder = pos;
      } else {
        nextStateByMenuId.get(item.menuId).sortOrder = pos;
      }
    });
  }

  allRoles.forEach((role, roleIdx) => {
    const visibleIds = computeRoleVisibleMenuIds(
      catalogueItems,
      grantsPerRole[roleIdx]
    );
    computeRoleSiblingOrder({
      roleId: role.roleId,
      otherSiblings,
      visibleIds,
      targetMenu,
      targetRoleOrders,
      desiredGlobalOrder,
      removeFromUnlistedRoles,
      autoGrantSuperAdmin,
      isCreate,
      isDelete,
      nextStateByMenuId,
      targetNextRoleOrders,
    });
  });

  const txUpdates = buildSiblingOrderTransactions(
    otherSiblings,
    nextStateByMenuId,
    now
  );
  if (txUpdates.length > 0) {
    await runTransactWriteInChunks(txUpdates);
  }

  return {
    sortOrder: targetNextSortOrder,
    roleSortOrders: targetNextRoleOrders,
    shiftedSiblingsCount: txUpdates.length,
  };
}

function buildRoleOrderUpdateTx(menuId, roleSortOrders, now) {
  return {
    Update: {
      TableName: RBAC_TABLES.menus,
      Key: { menuId },
      UpdateExpression:
        'SET roleSortOrders = :roleSortOrders, orderScheme = :orderScheme, updatedAt = :updatedAt',
      ExpressionAttributeValues: {
        ':roleSortOrders': roleSortOrders,
        ':orderScheme': 'v2',
        ':updatedAt': now,
      },
    },
  };
}

export async function resequenceOrdersForSingleRole(
  roleId,
  now = new Date().toISOString()
) {
  const [catalogue, grants] = await Promise.all([
    getMenuCatalogue({ forceRefresh: true }),
    getRolePermissions(roleId, { forceRefresh: true }),
  ]);

  const visibleIds = computeRoleVisibleMenuIds(catalogue.items, grants);
  const byParent = groupMenusByParent(catalogue.items);
  const txUpdates = [];

  for (const siblings of byParent.values()) {
    const visibleSiblings = sortMenus(
      siblings.filter((m) => visibleIds.has(m.menuId)),
      [roleId]
    );

    visibleSiblings.forEach((item, idx) => {
      const nextPos = idx + 1;
      if (Number(item.roleSortOrders?.[roleId]) !== nextPos) {
        txUpdates.push(
          buildRoleOrderUpdateTx(
            item.menuId,
            { ...(item.roleSortOrders || {}), [roleId]: nextPos },
            now
          )
        );
      }
    });

    for (const item of siblings) {
      if (
        !visibleIds.has(item.menuId) &&
        item.roleSortOrders &&
        Object.prototype.hasOwnProperty.call(item.roleSortOrders, roleId)
      ) {
        const nextRoleOrders = { ...item.roleSortOrders };
        delete nextRoleOrders[roleId];
        txUpdates.push(buildRoleOrderUpdateTx(item.menuId, nextRoleOrders, now));
      }
    }
  }

  if (txUpdates.length > 0) {
    await runTransactWriteInChunks(txUpdates);
  }
}

export async function listMenusAdmin() {
  const catalogue = await getMenuCatalogue({ forceRefresh: true });
  return catalogue.items;
}

async function grantSuperAdminDefaultMenuPermissions({
  menuId,
  menuKey,
  actorUserId,
  now,
}) {
  const superAdminRole = await getRoleByIdRaw(SUPER_ADMIN_ROLE_ID);
  if (!superAdminRole) return;

  const transactItems = SUPER_ADMIN_DEFAULT_MENU_ACTIONS.map(
    (permissionCode) => ({
      Put: {
        TableName: RBAC_TABLES.rolePermissions,
        Item: {
          roleId: SUPER_ADMIN_ROLE_ID,
          menuPermissionKey: `${menuId}#${permissionCode}`,
          menuId,
          menuKey,
          permissionCode,
          effect: 'ALLOW',
          updatedBy: actorUserId || 'system',
          updatedAt: now,
        },
      },
    })
  );
  await runTransactWriteInChunks(transactItems);
}

export async function createMenuAdmin(payload, actor) {
  const name = String(payload?.name || '').trim();
  if (!name) {
    throw createHttpError(400, 'Field "name" is required.');
  }

  const menuKey = normalizeSlug(payload?.menuKey, 'menuKey');
  const existingByKey = await getMenuByKey(menuKey);
  if (existingByKey) {
    throw createHttpError(409, `Menu with menuKey "${menuKey}" already exists.`, {
      code: 'MENU_KEY_EXISTS',
    });
  }

  const route = normalizeRoutePath(payload?.route, { required: true });
  const parentId = await validateParentMenuId(payload?.parentId, null);

  const catalogue = await getMenuCatalogue({ forceRefresh: true });
  const siblings = getSiblingMenus(catalogue.items, parentId, null);
  const hasExplicitOrder =
    payload?.sortOrder !== undefined &&
    payload?.sortOrder !== null &&
    String(payload.sortOrder).trim() !== '';
  const requestedSortOrder = hasExplicitOrder
    ? parseMenuSortOrder(payload.sortOrder)
    : getNextSiblingSortOrder(siblings);
  const parsedRoleSortOrders = parseRoleSortOrders(payload?.roleSortOrders);

  const icon = payload?.icon ? String(payload.icon).trim() : 'circle';
  const isActive =
    payload?.isActive !== undefined ? Boolean(payload.isActive) : true;
  const autoGrantSuperAdmin = payload?.autoGrantSuperAdmin !== false;

  const now = new Date().toISOString();
  const menuId = `menu-${menuKey.replace(/\./g, '-')}-${randomUUID().slice(0, 6)}`;
  const draftItem = {
    menuId,
    parentId,
    menuKey,
    name,
    icon,
    route,
    sortOrder: requestedSortOrder,
    roleSortOrders: {},
    orderScheme: 'v2',
    isActive,
    createdAt: now,
    updatedAt: now,
  };

  const { sortOrder, roleSortOrders, shiftedSiblingsCount } =
    await syncParentSiblingOrders({
      catalogueItems: catalogue.items,
      parentId,
      targetMenu: draftItem,
      desiredGlobalOrder: requestedSortOrder,
      targetRoleOrders: parsedRoleSortOrders,
      removeFromUnlistedRoles: Boolean(parsedRoleSortOrders),
      autoGrantSuperAdmin,
      isCreate: true,
      now,
    });

  const item = { ...draftItem, sortOrder, roleSortOrders };

  await docClient.send(
    new PutCommand({
      TableName: RBAC_TABLES.menus,
      Item: item,
      ConditionExpression: 'attribute_not_exists(menuId)',
    })
  );

  if (autoGrantSuperAdmin) {
    await grantSuperAdminDefaultMenuPermissions({
      menuId,
      menuKey,
      actorUserId: actor?.userId,
      now,
    });
  }

  invalidateAllRbacCaches();

  await writeAuditLog({
    entityKey: `MENU#${menuId}`,
    action: 'MENU_CREATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: {
      menuId,
      menuKey,
      name,
      route,
      parentId,
      sortOrder,
      roleSortOrders,
      shiftedSiblingsCount,
      isActive,
    },
  });

  return item;
}

async function extractMenuUpdates(menuId, updates, existing) {
  const nextValues = {};

  if (updates.name !== undefined) {
    const cleanName = String(updates.name).trim();
    if (!cleanName) {
      throw createHttpError(400, 'Field "name" cannot be empty.');
    }
    nextValues.name = cleanName;
  }

  if (updates.menuKey !== undefined) {
    const cleanKey = normalizeSlug(updates.menuKey, 'menuKey');
    if (cleanKey !== existing.menuKey) {
      const conflict = await getMenuByKey(cleanKey);
      if (conflict && conflict.menuId !== menuId) {
        throw createHttpError(
          409,
          `Another menu already uses menuKey "${cleanKey}".`,
          { code: 'MENU_KEY_EXISTS' }
        );
      }
    }
    nextValues.menuKey = cleanKey;
  }

  if (updates.route !== undefined) {
    nextValues.route = normalizeRoutePath(updates.route, { required: true });
  }
  if (updates.parentId !== undefined) {
    nextValues.parentId = await validateParentMenuId(updates.parentId, menuId);
  }
  if (updates.icon !== undefined) {
    nextValues.icon = updates.icon ? String(updates.icon).trim() : 'circle';
  }
  if (updates.sortOrder !== undefined) {
    nextValues.sortOrder = parseMenuSortOrder(updates.sortOrder);
  }
  if (updates.isActive !== undefined) {
    if (typeof updates.isActive !== 'boolean') {
      throw createHttpError(400, 'Field "isActive" must be a boolean.');
    }
    nextValues.isActive = updates.isActive;
  }

  const parsedRoleSortOrders = parseRoleSortOrders(updates.roleSortOrders);
  if (
    Object.keys(nextValues).length === 0 &&
    parsedRoleSortOrders === undefined
  ) {
    throw createHttpError(400, 'Provide at least one menu field to update.');
  }

  return { nextValues, parsedRoleSortOrders };
}

async function syncDenormalizedMenuKey(menuId, nextMenuKey, now) {
  const affectedGrants = await queryAllPages({
    TableName: RBAC_TABLES.rolePermissions,
    IndexName: RBAC_INDEXES.rolePermissionsByMenu,
    KeyConditionExpression: 'menuId = :menuId',
    ExpressionAttributeValues: { ':menuId': menuId },
  });

  if (affectedGrants.length === 0) return;

  const syncTx = affectedGrants.map((grant) => ({
    Update: {
      TableName: RBAC_TABLES.rolePermissions,
      Key: {
        roleId: grant.roleId,
        menuPermissionKey: grant.menuPermissionKey,
      },
      UpdateExpression: 'SET menuKey = :menuKey, updatedAt = :updatedAt',
      ExpressionAttributeValues: {
        ':menuKey': nextMenuKey,
        ':updatedAt': now,
      },
    },
  }));
  await runTransactWriteInChunks(syncTx);
}

async function applyMenuOrderRepositioning({
  existing,
  nextValues,
  updates,
  parsedRoleSortOrders,
  now,
}) {
  const catalogue = await getMenuCatalogue({ forceRefresh: true });
  const oldParentId = existing.parentId || ROOT_PARENT_ID;
  const targetParentId = nextValues.parentId ?? oldParentId;
  const parentChanged = targetParentId !== oldParentId;

  if (parentChanged) {
    await syncParentSiblingOrders({
      catalogueItems: catalogue.items,
      parentId: oldParentId,
      targetMenu: existing,
      isDelete: true,
      now,
    });
  }

  const refreshedCatalogue = parentChanged
    ? await getMenuCatalogue({ forceRefresh: true })
    : catalogue;

  const targetSortOrder =
    nextValues.sortOrder ?? Number(existing.sortOrder ?? 1);
  const { sortOrder, roleSortOrders } = await syncParentSiblingOrders({
    catalogueItems: refreshedCatalogue.items,
    parentId: targetParentId,
    targetMenu: {
      ...existing,
      ...nextValues,
      parentId: targetParentId,
    },
    desiredGlobalOrder:
      updates.sortOrder !== undefined || parentChanged
        ? targetSortOrder
        : undefined,
    targetRoleOrders: parsedRoleSortOrders,
    removeFromUnlistedRoles: Boolean(parsedRoleSortOrders),
    now,
  });

  if (updates.sortOrder !== undefined || parentChanged) {
    nextValues.sortOrder = sortOrder;
  }
  nextValues.roleSortOrders = roleSortOrders;
}

export async function updateMenuAdmin(menuId, updates, actor) {
  const existing = await getMenuById(menuId);
  if (!existing) {
    throw createHttpError(404, `Menu "${menuId}" was not found.`);
  }

  const { nextValues, parsedRoleSortOrders } = await extractMenuUpdates(
    menuId,
    updates,
    existing
  );

  const now = new Date().toISOString();
  nextValues.updatedAt = now;
  nextValues.orderScheme = 'v2';

  if (
    updates.sortOrder !== undefined ||
    updates.parentId !== undefined ||
    parsedRoleSortOrders !== undefined
  ) {
    await applyMenuOrderRepositioning({
      existing,
      nextValues,
      updates,
      parsedRoleSortOrders,
      now,
    });
  }

  const setExpressions = [];
  const names = {};
  const values = {};

  for (const [key, val] of Object.entries(nextValues)) {
    setExpressions.push(`#${key} = :${key}`);
    names[`#${key}`] = key;
    values[`:${key}`] = val;
  }

  const res = await docClient.send(
    new UpdateCommand({
      TableName: RBAC_TABLES.menus,
      Key: { menuId },
      UpdateExpression: `SET ${setExpressions.join(', ')}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
      ConditionExpression: 'attribute_exists(menuId)',
      ReturnValues: 'ALL_NEW',
    })
  );

  if (nextValues.menuKey && nextValues.menuKey !== existing.menuKey) {
    await syncDenormalizedMenuKey(menuId, nextValues.menuKey, now);
  }

  invalidateAllRbacCaches();

  await writeAuditLog({
    entityKey: `MENU#${menuId}`,
    action: 'MENU_UPDATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: { menuId, changes: nextValues },
  });

  return res.Attributes;
}

export async function deactivateMenuAdmin(menuId, actor) {
  const existing = await getMenuById(menuId);
  if (!existing) {
    throw createHttpError(404, `Menu "${menuId}" was not found.`);
  }

  const now = new Date().toISOString();
  const res = await docClient.send(
    new UpdateCommand({
      TableName: RBAC_TABLES.menus,
      Key: { menuId },
      UpdateExpression: 'SET isActive = :inactive, updatedAt = :now',
      ExpressionAttributeValues: {
        ':inactive': false,
        ':now': now,
      },
      ConditionExpression: 'attribute_exists(menuId)',
      ReturnValues: 'ALL_NEW',
    })
  );

  invalidateAllRbacCaches();

  await writeAuditLog({
    entityKey: `MENU#${menuId}`,
    action: 'MENU_DEACTIVATED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: { menuId, menuKey: existing.menuKey, name: existing.name },
  });

  return res.Attributes;
}

export async function deleteMenuAdmin(menuId, actor) {
  const existing = await getMenuById(menuId);
  if (!existing) {
    throw createHttpError(404, `Menu "${menuId}" was not found.`);
  }

  if (PROTECTED_MENU_KEYS.has(existing.menuKey)) {
    throw createHttpError(
      400,
      `Core system menu "${existing.name}" (${existing.menuKey}) cannot be deleted to prevent system lockout.`,
      { code: 'PROTECTED_MENU' }
    );
  }

  const catalogue = await getMenuCatalogue({ forceRefresh: true });
  const promotedParentId = existing.parentId || ROOT_PARENT_ID;
  const directChildren = catalogue.items.filter(
    (m) => (m.parentId || ROOT_PARENT_ID) === menuId
  );

  const [affectedGrants, matchingOverrides] = await Promise.all([
    queryAllPages({
      TableName: RBAC_TABLES.rolePermissions,
      IndexName: RBAC_INDEXES.rolePermissionsByMenu,
      KeyConditionExpression: 'menuId = :menuId',
      ExpressionAttributeValues: { ':menuId': menuId },
    }),
    scanAllPages({
      TableName: RBAC_TABLES.userOverrides,
      FilterExpression: 'menuId = :menuId',
      ExpressionAttributeValues: { ':menuId': menuId },
    }),
  ]);

  const now = new Date().toISOString();
  const transactItems = [
    {
      Delete: {
        TableName: RBAC_TABLES.menus,
        Key: { menuId },
        ConditionExpression: 'attribute_exists(menuId)',
      },
    },
    ...directChildren.map((child) => ({
      Update: {
        TableName: RBAC_TABLES.menus,
        Key: { menuId: child.menuId },
        UpdateExpression: 'SET parentId = :parentId, updatedAt = :updatedAt',
        ExpressionAttributeValues: {
          ':parentId': promotedParentId,
          ':updatedAt': now,
        },
      },
    })),
    ...affectedGrants.map((grant) => ({
      Delete: {
        TableName: RBAC_TABLES.rolePermissions,
        Key: {
          roleId: grant.roleId,
          menuPermissionKey: grant.menuPermissionKey,
        },
      },
    })),
    ...matchingOverrides.map((ov) => ({
      Delete: {
        TableName: RBAC_TABLES.userOverrides,
        Key: {
          userId: ov.userId,
          menuPermissionKey: ov.menuPermissionKey,
        },
      },
    })),
  ];

  await runTransactWriteInChunks(transactItems);
  invalidateAllRbacCaches();

  const postDeleteCatalogue = await getMenuCatalogue({ forceRefresh: true });
  await syncParentSiblingOrders({
    catalogueItems: postDeleteCatalogue.items,
    parentId: promotedParentId,
    isDelete: true,
    now,
  });

  invalidateAllRbacCaches();

  await writeAuditLog({
    entityKey: `MENU#${menuId}`,
    action: 'MENU_DELETED',
    actorUserId: actor?.userId,
    actorEmail: actor?.email,
    details: {
      menuId,
      menuKey: existing.menuKey,
      name: existing.name,
      promotedCount: directChildren.length,
      removedGrantsCount: affectedGrants.length,
    },
  });

  return {
    deletedMenuId: menuId,
    menu: existing,
    promotedCount: directChildren.length,
  };
}
