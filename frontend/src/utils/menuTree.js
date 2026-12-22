/**
 * Shared helpers to organize flat DynamoDB menu items into nested submenu trees.
 */

export function sortMenuItems(items) {
  return [...items].sort(
    (a, b) =>
      Number(a.order ?? 0) - Number(b.order ?? 0) ||
      String(a.label || '').localeCompare(String(b.label || ''))
  );
}

export function buildMenuTree(menus) {
  const byId = new Map(menus.map((item) => [item.menuId, item]));
  const childrenByParent = new Map();

  for (const item of menus) {
    const hasValidParent = Boolean(item.parentId && byId.has(item.parentId));
    const parentKey = hasValidParent ? item.parentId : '__root__';
    if (!childrenByParent.has(parentKey)) {
      childrenByParent.set(parentKey, []);
    }
    childrenByParent.get(parentKey).push(item);
  }

  function buildNodes(parentKey, visited) {
    const siblings = sortMenuItems(childrenByParent.get(parentKey) || []);
    return siblings.map((item) => {
      if (visited.has(item.menuId)) {
        return { ...item, children: [] };
      }
      const nextVisited = new Set(visited);
      nextVisited.add(item.menuId);
      return {
        ...item,
        children: buildNodes(item.menuId, nextVisited),
      };
    });
  }

  return buildNodes('__root__', new Set());
}

export function flattenMenuTree(menus) {
  const tree = buildMenuTree(menus);
  const rows = [];

  function walk(nodes, depth, parentLabel) {
    for (const node of nodes) {
      const { children, ...rest } = node;
      rows.push({
        ...rest,
        depth,
        parentLabel,
        childCount: children.length,
      });
      if (children.length > 0) {
        walk(children, depth + 1, node.label);
      }
    }
  }

  walk(tree, 0, null);
  return rows;
}
