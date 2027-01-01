import { randomUUID } from 'node:crypto';
import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { docClient, TABLE_NAME } from '../config/dynamodb.js';
import { scanAllPages } from '../utils/dynamo.js';
import { createHttpError } from '../utils/httpError.js';
import { normalizeRoutePath } from '../utils/validation.js';

export const VALID_PORTALS = ['user', 'admin', 'superadmin'];
export { normalizeRoutePath as normalizePath };

const RESERVED_PORTAL_PATHS = {
  user: new Set(['/menus', '/dashboard']),
  admin: new Set(['/menus', '/admin/menus']),
  superadmin: new Set(['/menus', '/superadmin/menus']),
};

/** Resolve which portal owns a menu item (legacy items without `portal` belong to `user`). */
export function resolveMenuPortal(item) {
  return VALID_PORTALS.includes(item?.portal) ? item.portal : 'user';
}

export function normalizePortal(portal) {
  const normalized = String(portal || '')
    .trim()
    .toLowerCase();
  if (!VALID_PORTALS.includes(normalized)) {
    throw createHttpError(
      400,
      `Portal must be one of: ${VALID_PORTALS.join(', ')}.`
    );
  }
  return normalized;
}

function validatePortalPath(normalizedPath, portal) {
  const reserved = RESERVED_PORTAL_PATHS[portal];
  if (reserved?.has(normalizedPath)) {
    throw createHttpError(
      400,
      `Path "${normalizedPath}" is reserved for Menu Management.`
    );
  }

  for (const otherPortal of VALID_PORTALS) {
    if (otherPortal === portal || otherPortal === 'user') continue;
    const prefix = `/${otherPortal}`;
    if (
      normalizedPath === prefix ||
      normalizedPath.startsWith(`${prefix}/`)
    ) {
      throw createHttpError(
        400,
        `Paths starting with "${prefix}" are reserved for the ${otherPortal} portal.`
      );
    }
  }
}

const FIELD_NORMALIZERS = {
  label: (val) => String(val).trim(),
  path: (val) => normalizeRoutePath(val),
  icon: (val) => (val ? String(val).trim() : 'circle'),
  order: (val) => Number(val),
  isActive: (val) => Boolean(val),
  parentId: (val) => (val ? String(val).trim() || null : null),
};

function isEffectivelyActive(item, byId) {
  const visited = new Set();
  let current = item;

  while (current) {
    if (current.isActive === false) return false;
    if (!current.parentId) return true;
    if (visited.has(current.menuId)) return false;
    visited.add(current.menuId);

    const parent = byId.get(current.parentId);
    if (!parent) return false;
    current = parent;
  }

  return true;
}

async function fetchRawMenuById(menuId) {
  const response = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { menuId },
    })
  );
  return response.Item ?? null;
}

async function validateParentAssignment(
  parentId,
  currentMenuId = null,
  portal = 'user'
) {
  const normalizedParentId = FIELD_NORMALIZERS.parentId(parentId);
  if (!normalizedParentId) return null;

  if (currentMenuId && normalizedParentId === currentMenuId) {
    throw createHttpError(400, 'A menu item cannot be its own parent.');
  }

  const visited = new Set(currentMenuId ? [currentMenuId] : []);
  let cursorId = normalizedParentId;

  while (cursorId) {
    if (visited.has(cursorId)) {
      throw createHttpError(
        400,
        'Invalid parent assignment: circular menu hierarchy is not allowed.'
      );
    }
    visited.add(cursorId);

    const ancestor = await fetchRawMenuById(cursorId);
    if (!ancestor || resolveMenuPortal(ancestor) !== portal) {
      throw createHttpError(
        400,
        `Parent menu item "${normalizedParentId}" was not found in this portal.`
      );
    }
    cursorId = ancestor.parentId || null;
  }

  return normalizedParentId;
}

/**
 * Fetch menu items from DynamoDB scoped strictly to `portal`, optionally filtering to
 * active items (excluding submenus whose parent is hidden), sorted deterministically.
 */
export async function getAllMenus({ activeOnly = false, portal = null } = {}) {
  const targetPortal = portal ? normalizePortal(portal) : null;
  const items = await scanAllPages({ TableName: TABLE_NAME });

  let filtered = targetPortal
    ? items.filter((item) => resolveMenuPortal(item) === targetPortal)
    : items;

  if (activeOnly) {
    const byId = new Map(filtered.map((item) => [item.menuId, item]));
    filtered = filtered.filter((item) => isEffectivelyActive(item, byId));
  }

  return filtered.sort(
    (a, b) =>
      Number(a.order ?? 0) - Number(b.order ?? 0) ||
      String(a.label || '').localeCompare(String(b.label || ''))
  );
}

/** Fetch a single menu item by `menuId`, enforcing portal ownership when `portal` is given. */
export async function getMenuById(menuId, portal = null) {
  const item = await fetchRawMenuById(menuId);
  if (!item) return null;

  if (portal !== null) {
    const targetPortal = normalizePortal(portal);
    if (resolveMenuPortal(item) !== targetPortal) {
      throw createHttpError(
        403,
        'Access denied. This menu item belongs to another portal.'
      );
    }
  }

  return item;
}

/** Create a new menu item strictly inside `portal`. */
export async function createMenu(data, portal) {
  const targetPortal = normalizePortal(portal);
  const normalizedPath = FIELD_NORMALIZERS.path(data.path);
  validatePortalPath(normalizedPath, targetPortal);

  const normalizedParentId = await validateParentAssignment(
    data.parentId,
    null,
    targetPortal
  );
  const now = new Date().toISOString();

  const item = {
    menuId: randomUUID(),
    portal: targetPortal,
    label: FIELD_NORMALIZERS.label(data.label),
    path: normalizedPath,
    icon: FIELD_NORMALIZERS.icon(data.icon),
    order: data.order !== undefined ? Number(data.order) : 0,
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    parentId: normalizedParentId,
    createdAt: now,
    updatedAt: now,
  };

  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
      ConditionExpression: 'attribute_not_exists(menuId)',
    })
  );

  return item;
}

/**
 * Partially update an existing menu item after verifying portal ownership.
 * Uses ExpressionAttributeNames so DynamoDB reserved words like `order` and `path` work safely.
 */
export async function updateMenu(menuId, updates, portal) {
  const targetPortal = normalizePortal(portal);
  const existing = await fetchRawMenuById(menuId);
  if (!existing) {
    throw createHttpError(404, `Menu item with id "${menuId}" was not found`);
  }
  if (resolveMenuPortal(existing) !== targetPortal) {
    throw createHttpError(
      403,
      'Access denied. You can only modify menus belonging to your own portal.'
    );
  }

  if (updates.path !== undefined) {
    validatePortalPath(normalizeRoutePath(updates.path), targetPortal);
  }
  if (updates.parentId !== undefined) {
    await validateParentAssignment(updates.parentId, menuId, targetPortal);
  }

  const setExpressions = [];
  const expressionAttributeNames = {};
  const expressionAttributeValues = {};

  for (const [field, normalize] of Object.entries(FIELD_NORMALIZERS)) {
    if (updates[field] !== undefined) {
      const nameKey = `#${field}`;
      const valueKey = `:${field}`;
      setExpressions.push(`${nameKey} = ${valueKey}`);
      expressionAttributeNames[nameKey] = field;
      expressionAttributeValues[valueKey] = normalize(updates[field]);
    }
  }

  setExpressions.push('#portal = :portal');
  expressionAttributeNames['#portal'] = 'portal';
  expressionAttributeValues[':portal'] = targetPortal;

  setExpressions.push('#updatedAt = :updatedAt');
  expressionAttributeNames['#updatedAt'] = 'updatedAt';
  expressionAttributeValues[':updatedAt'] = new Date().toISOString();

  try {
    const response = await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { menuId },
        UpdateExpression: `SET ${setExpressions.join(', ')}`,
        ExpressionAttributeNames: expressionAttributeNames,
        ExpressionAttributeValues: expressionAttributeValues,
        ConditionExpression: 'attribute_exists(menuId)',
        ReturnValues: 'ALL_NEW',
      })
    );
    return response.Attributes;
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      throw createHttpError(404, `Menu item with id "${menuId}" was not found`);
    }
    throw err;
  }
}

/**
 * Delete a menu item by ID within `portal` and promote any direct child submenus
 * in the same portal to top-level (`parentId: null`).
 */
export async function deleteMenu(menuId, portal) {
  const targetPortal = normalizePortal(portal);
  const existing = await fetchRawMenuById(menuId);
  if (!existing) {
    throw createHttpError(404, `Menu item with id "${menuId}" was not found`);
  }
  if (resolveMenuPortal(existing) !== targetPortal) {
    throw createHttpError(
      403,
      'Access denied. You can only delete menus belonging to your own portal.'
    );
  }

  let deleted;
  try {
    const response = await docClient.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: { menuId },
        ConditionExpression: 'attribute_exists(menuId)',
        ReturnValues: 'ALL_OLD',
      })
    );
    deleted = response.Attributes;
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      throw createHttpError(404, `Menu item with id "${menuId}" was not found`);
    }
    throw err;
  }

  const portalMenus = await getAllMenus({
    activeOnly: false,
    portal: targetPortal,
  });
  const children = portalMenus.filter((item) => item.parentId === menuId);

  if (children.length > 0) {
    await Promise.all(
      children.map((child) =>
        updateMenu(child.menuId, { parentId: null }, targetPortal)
      )
    );
  }

  return {
    deleted,
    promotedCount: children.length,
  };
}
