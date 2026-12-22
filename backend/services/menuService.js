import { randomUUID } from 'node:crypto';
import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { docClient, TABLE_NAME } from '../config/dynamodb.js';

/** Ensure every route path begins with a single leading slash. */
export function normalizePath(rawPath) {
  const trimmed = String(rawPath).trim();
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function createNotFoundError(menuId) {
  const err = new Error(`Menu item with id "${menuId}" was not found`);
  err.statusCode = 404;
  return err;
}

function createValidationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

const FIELD_NORMALIZERS = {
  label: (val) => String(val).trim(),
  path: (val) => normalizePath(val),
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

async function validateParentAssignment(parentId, currentMenuId = null) {
  const normalizedParentId = FIELD_NORMALIZERS.parentId(parentId);
  if (!normalizedParentId) return null;

  if (currentMenuId && normalizedParentId === currentMenuId) {
    throw createValidationError('A menu item cannot be its own parent.');
  }

  const visited = new Set(currentMenuId ? [currentMenuId] : []);
  let cursorId = normalizedParentId;

  while (cursorId) {
    if (visited.has(cursorId)) {
      throw createValidationError(
        'Invalid parent assignment: circular menu hierarchy is not allowed.'
      );
    }
    visited.add(cursorId);

    const ancestor = await getMenuById(cursorId);
    if (!ancestor) {
      throw createValidationError(
        `Parent menu item "${normalizedParentId}" was not found.`
      );
    }
    cursorId = ancestor.parentId || null;
  }

  return normalizedParentId;
}

/**
 * Fetch all menu items from DynamoDB, optionally filtering to active items
 * (excluding submenus whose parent is hidden), and sort deterministically by `order` ascending.
 */
export async function getAllMenus({ activeOnly = false } = {}) {
  const items = [];
  let exclusiveStartKey;

  do {
    const response = await docClient.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        ExclusiveStartKey: exclusiveStartKey,
      })
    );
    if (response.Items) {
      items.push(...response.Items);
    }
    exclusiveStartKey = response.LastEvaluatedKey;
  } while (exclusiveStartKey);

  let filtered = items;
  if (activeOnly) {
    const byId = new Map(items.map((item) => [item.menuId, item]));
    filtered = items.filter((item) => isEffectivelyActive(item, byId));
  }

  return filtered.sort(
    (a, b) =>
      Number(a.order ?? 0) - Number(b.order ?? 0) ||
      String(a.label || '').localeCompare(String(b.label || ''))
  );
}

/** Fetch a single menu item by its primary key (`menuId`). */
export async function getMenuById(menuId) {
  const response = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { menuId },
    })
  );
  return response.Item ?? null;
}

/** Create a new menu item in DynamoDB. */
export async function createMenu(data) {
  const normalizedParentId = await validateParentAssignment(data.parentId);
  const now = new Date().toISOString();

  const item = {
    menuId: randomUUID(),
    label: FIELD_NORMALIZERS.label(data.label),
    path: FIELD_NORMALIZERS.path(data.path),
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
 * Partially update an existing menu item.
 * Uses ExpressionAttributeNames so DynamoDB reserved words like `order` and `path` work safely.
 */
export async function updateMenu(menuId, updates) {
  if (updates.parentId !== undefined) {
    await validateParentAssignment(updates.parentId, menuId);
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
      throw createNotFoundError(menuId);
    }
    throw err;
  }
}

/**
 * Delete a menu item by ID and promote any direct child submenus to top-level (`parentId: null`)
 * so submenus are preserved and can be reassigned under another menu ID later.
 */
export async function deleteMenu(menuId) {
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
      throw createNotFoundError(menuId);
    }
    throw err;
  }

  const allMenus = await getAllMenus({ activeOnly: false });
  const children = allMenus.filter((item) => item.parentId === menuId);

  if (children.length > 0) {
    await Promise.all(
      children.map((child) => updateMenu(child.menuId, { parentId: null }))
    );
  }

  return {
    deleted,
    promotedCount: children.length,
  };
}
