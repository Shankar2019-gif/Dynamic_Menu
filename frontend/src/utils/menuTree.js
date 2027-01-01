/**
 * Shared helpers to organize flat and nested RBAC menu catalogues
 * and match routes cleanly across dynamic menus and submenus.
 */

export const ROOT_PARENT_ID = 'ROOT';

export function normalizeRoutePath(pathname) {
  const trimmed = String(pathname || '/')
    .trim()
    .replace(/\/{2,}/g, '/');
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash;
}

export function getEffectiveMenuSortOrder(item, roleId = null) {
  if (
    roleId &&
    item?.roleSortOrders &&
    typeof item.roleSortOrders === 'object'
  ) {
    const roleVal = item.roleSortOrders[roleId];
    if (
      roleVal !== undefined &&
      roleVal !== null &&
      String(roleVal).trim() !== '' &&
      Number.isFinite(Number(roleVal))
    ) {
      return Number(roleVal);
    }
  }
  return Number(item?.sortOrder ?? item?.order ?? 0);
}

export function sortMenuItems(items, roleId = null) {
  return [...items].sort(
    (a, b) =>
      getEffectiveMenuSortOrder(a, roleId) -
        getEffectiveMenuSortOrder(b, roleId) ||
      Number(a.sortOrder ?? a.order ?? 0) -
        Number(b.sortOrder ?? b.order ?? 0) ||
      String(a.name || a.label || '').localeCompare(
        String(b.name || b.label || '')
      )
  );
}

export function buildRbacMenuTree(flatMenus = [], roleId = null) {
  const byId = new Map(flatMenus.map((item) => [item.menuId, item]));
  const childrenByParent = new Map();

  for (const item of flatMenus) {
    const parentId =
      item.parentId &&
      item.parentId !== ROOT_PARENT_ID &&
      byId.has(item.parentId)
        ? item.parentId
        : ROOT_PARENT_ID;

    if (!childrenByParent.has(parentId)) {
      childrenByParent.set(parentId, []);
    }
    childrenByParent.get(parentId).push(item);
  }

  function walk(parentId, visited) {
    const siblings = sortMenuItems(childrenByParent.get(parentId) || [], roleId);
    return siblings.map((item) => {
      if (visited.has(item.menuId)) {
        return { ...item, children: [] };
      }
      const nextVisited = new Set(visited);
      nextVisited.add(item.menuId);
      return {
        ...item,
        children: walk(item.menuId, nextVisited),
      };
    });
  }

  return walk(ROOT_PARENT_ID, new Set());
}

export function flattenRbacMenuTree(nestedOrFlatMenus = [], roleId = null) {
  const isAlreadyNested = nestedOrFlatMenus.some((item) =>
    Array.isArray(item.children)
  );
  const tree = isAlreadyNested
    ? sortMenuItems(nestedOrFlatMenus, roleId)
    : buildRbacMenuTree(nestedOrFlatMenus, roleId);

  const rows = [];

  function walk(nodes, depth, parentNode) {
    for (const node of sortMenuItems(nodes, roleId)) {
      const children = Array.isArray(node.children) ? node.children : [];
      rows.push({
        ...node,
        effectiveOrder: getEffectiveMenuSortOrder(node, roleId),
        depth,
        parentName: parentNode?.name || null,
        parentMenuKey: parentNode?.menuKey || null,
        parentRoute: parentNode?.route || null,
        childCount: children.length,
      });
      if (children.length > 0) {
        walk(children, depth + 1, node);
      }
    }
  }

  walk(tree, 0, null);
  return rows;
}

export function findAuthorizedMenuByPath(nestedMenus = [], pathname) {
  const target = normalizeRoutePath(pathname);
  const flat = flattenRbacMenuTree(nestedMenus);
  return flat.find((m) => normalizeRoutePath(m.route) === target) || null;
}

/** Return the set of menuIds visible to a role (direct `view` grant or authorized child). */
export function getRoleVisibleMenuIdSet(menus, matrix = {}) {
  const directIds = new Set(
    Object.entries(matrix || {})
      .filter(([, perms]) => Array.isArray(perms) && perms.includes('view'))
      .map(([menuId]) => menuId)
  );

  const childrenByParent = new Map();
  for (const menu of menus) {
    const pid = menu.parentId || ROOT_PARENT_ID;
    if (!childrenByParent.has(pid)) childrenByParent.set(pid, []);
    childrenByParent.get(pid).push(menu);
  }

  const visible = new Set();
  const visiting = new Set();

  function isVisible(menuId) {
    if (visible.has(menuId)) return true;
    if (visiting.has(menuId)) return false;
    visiting.add(menuId);

    let ok = directIds.has(menuId);
    for (const child of childrenByParent.get(menuId) || []) {
      if (isVisible(child.menuId)) ok = true;
    }

    visiting.delete(menuId);
    if (ok) visible.add(menuId);
    return ok;
  }

  for (const menu of menus) {
    isVisible(menu.menuId);
  }
  return visible;
}

export function filterFlattenedMenus(menus, searchTerm = '', roleId = null) {
  const rows = flattenRbacMenuTree(menus, roleId);
  const query = searchTerm.trim().toLowerCase();
  if (!query) return rows;
  return rows.filter(
    (item) =>
      item.name.toLowerCase().includes(query) ||
      item.menuKey.toLowerCase().includes(query)
  );
}
