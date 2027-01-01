import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createRbacMenu,
  deactivateRbacMenu,
  deleteRbacMenu,
  fetchRbacMenus,
  fetchRolePermissionsMatrix,
  fetchRoles,
  updateRbacMenu,
  updateRolePermissionsMatrix,
} from '../api/rbacApi.js';
import AlertMessage from '../components/AlertMessage.jsx';
import PermissionGuard from '../components/PermissionGuard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  flattenRbacMenuTree,
  getEffectiveMenuSortOrder,
  getRoleVisibleMenuIdSet,
  ROOT_PARENT_ID,
} from '../utils/menuTree.js';
import MenuCatalogueTable from './MenuCatalogueTable.jsx';
import MenuFormPanel from './MenuFormPanel.jsx';

const SUPER_ADMIN_ROLE_ID = 'role-super-admin';
const PROTECTED_SUPER_ADMIN_MENU_KEYS = new Set([
  'administration.users',
  'administration.roles',
  'administration.menus',
  'administration.permissions',
  'administration.audit-logs',
]);
const PROTECTED_DELETE_MENU_KEYS = new Set([
  'dashboard',
  'administration',
  ...PROTECTED_SUPER_ADMIN_MENU_KEYS,
]);

function isAdministrationMenu(menuKey = '') {
  return (
    menuKey === 'administration' ||
    String(menuKey).startsWith('administration.')
  );
}

function getNextSortOrder(menus, parentId, roleId = null, roleMatrices = {}) {
  const targetParent = parentId || ROOT_PARENT_ID;
  let siblings = menus.filter(
    (m) => (m.parentId || ROOT_PARENT_ID) === targetParent
  );
  if (roleId) {
    const visibleSet = getRoleVisibleMenuIdSet(menus, roleMatrices[roleId] || {});
    siblings = siblings.filter((m) => visibleSet.has(m.menuId));
    if (!siblings.length) return 1;
    return (
      Math.max(...siblings.map((m) => getEffectiveMenuSortOrder(m, roleId) || 0)) +
      1
    );
  }
  if (!siblings.length) return 1;
  return Math.max(...siblings.map((m) => Number(m.sortOrder) || 0)) + 1;
}

function suggestSlugAndRoute(menus, rawName, parentId) {
  const slug = rawName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) return { menuKey: '', route: '' };

  const parent = menus.find((m) => m.menuId === parentId);
  if (parent && parentId !== ROOT_PARENT_ID) {
    const cleanParentRoute =
      parent.route === '/' ? '' : parent.route.replace(/\/+$/, '');
    return {
      menuKey: `${parent.menuKey}.${slug}`,
      route: `${cleanParentRoute}/${slug}`,
    };
  }
  return { menuKey: slug, route: `/${slug}` };
}

function MenuManagementContent() {
  const { can, isSuperAdmin, refreshAuthorization } = useAuth();
  const canCreate = can('administration.menus', 'create');
  const canEdit = can('administration.menus', 'edit');
  const canDelete = can('administration.menus', 'delete');
  const canViewMatrix = can('administration.permissions', 'view');
  const canEditMatrix = can('administration.permissions', 'edit');

  const [menus, setMenus] = useState([]);
  const [roles, setRoles] = useState([]);
  const [roleMatrices, setRoleMatrices] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [selectedRoleIds, setSelectedRoleIds] = useState([SUPER_ADMIN_ROLE_ID]);
  const [roleSortOrders, setRoleSortOrders] = useState({
    [SUPER_ADMIN_ROLE_ID]: 1,
  });
  const [navPreviewRoleId, setNavPreviewRoleId] = useState('ALL');
  const [formState, setFormState] = useState({
    name: '',
    menuKey: '',
    route: '',
    parentId: ROOT_PARENT_ID,
    icon: 'circle',
    sortOrder: 1,
    isActive: true,
    autoGrantSuperAdmin: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const nameInputRef = useRef(null);
  const sortOrderTouchedRef = useRef(false);
  const roleOrderTouchedRef = useRef(new Set());

  const loadMenus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchRbacMenus();
      setMenus(items);

      if (canViewMatrix) {
        const rolesList = await fetchRoles();
        setRoles(rolesList);
        const matrixEntries = await Promise.all(
          rolesList.map(async (role) => {
            try {
              const res = await fetchRolePermissionsMatrix(role.roleId);
              return [role.roleId, res.matrix || {}];
            } catch {
              return [role.roleId, {}];
            }
          })
        );
        setRoleMatrices(Object.fromEntries(matrixEntries));
      }
      return items;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [canViewMatrix]);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  useEffect(() => {
    if (editingId || sortOrderTouchedRef.current) return;
    const nextGlobal = getNextSortOrder(menus, formState.parentId);
    setFormState((prev) => ({ ...prev, sortOrder: nextGlobal }));
    setRoleSortOrders((prev) => {
      const next = { ...prev };
      for (const roleId of selectedRoleIds) {
        if (!roleOrderTouchedRef.current.has(roleId)) {
          next[roleId] = getNextSortOrder(
            menus,
            formState.parentId,
            roleId,
            roleMatrices
          );
        }
      }
      return next;
    });
  }, [menus, roleMatrices, selectedRoleIds, editingId, formState.parentId]);

  const activeRoles = useMemo(
    () => roles.filter((r) => (r.status || 'ACTIVE') === 'ACTIVE'),
    [roles]
  );

  const visibleMenuIdsByRole = useMemo(() => {
    const map = {};
    for (const role of roles) {
      map[role.roleId] = getRoleVisibleMenuIdSet(
        menus,
        roleMatrices[role.roleId] || {}
      );
    }
    return map;
  }, [menus, roles, roleMatrices]);

  const roleVisibilityByMenuId = useMemo(() => {
    const map = {};
    for (const role of roles) {
      const matrix = roleMatrices[role.roleId] || {};
      for (const [menuId, perms] of Object.entries(matrix)) {
        if (Array.isArray(perms) && perms.includes('view')) {
          if (!map[menuId]) map[menuId] = [];
          map[menuId].push(role);
        }
      }
    }
    return map;
  }, [roles, roleMatrices]);

  const hierarchicalRows = useMemo(() => {
    if (navPreviewRoleId !== 'ALL') {
      const visibleSet = visibleMenuIdsByRole[navPreviewRoleId];
      const roleFiltered = visibleSet
        ? menus.filter((m) => visibleSet.has(m.menuId))
        : menus;
      return flattenRbacMenuTree(roleFiltered, navPreviewRoleId);
    }
    return flattenRbacMenuTree(menus);
  }, [menus, navPreviewRoleId, visibleMenuIdsByRole]);

  const filteredRows = useMemo(() => {
    const base = isSuperAdmin
      ? hierarchicalRows
      : hierarchicalRows.filter((item) => !isAdministrationMenu(item.menuKey));

    const q = searchTerm.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.menuKey.toLowerCase().includes(q) ||
        item.route.toLowerCase().includes(q)
    );
  }, [hierarchicalRows, isSuperAdmin, searchTerm]);

  const parentOptions = useMemo(
    () =>
      hierarchicalRows.filter(
        (item) =>
          item.menuId !== editingId &&
          item.depth < 2 &&
          (isSuperAdmin || !isAdministrationMenu(item.menuKey))
      ),
    [hierarchicalRows, editingId, isSuperAdmin]
  );

  const selectedParent = useMemo(
    () => menus.find((m) => m.menuId === formState.parentId) || null,
    [menus, formState.parentId]
  );

  function resetForm(nextParentId = ROOT_PARENT_ID, latestMenus = menus) {
    sortOrderTouchedRef.current = false;
    roleOrderTouchedRef.current = new Set();
    setEditingId(null);
    setSelectedRoleIds([SUPER_ADMIN_ROLE_ID]);
    const targetMenus = latestMenus || menus;
    setRoleSortOrders({
      [SUPER_ADMIN_ROLE_ID]: getNextSortOrder(
        targetMenus,
        nextParentId,
        SUPER_ADMIN_ROLE_ID,
        roleMatrices
      ),
    });
    setFormState({
      name: '',
      menuKey: '',
      route: '',
      parentId: nextParentId,
      icon: 'circle',
      sortOrder: getNextSortOrder(targetMenus, nextParentId),
      isActive: true,
      autoGrantSuperAdmin: true,
    });
  }

  function focusNameField() {
    nameInputRef.current?.focus();
    nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function startEdit(item) {
    setFeedback(null);
    sortOrderTouchedRef.current = true;
    setEditingId(item.menuId);
    const visibleRoles = (roleVisibilityByMenuId[item.menuId] || []).map(
      (r) => r.roleId
    );
    roleOrderTouchedRef.current = new Set(visibleRoles);
    const initialRoleOrders = {};
    for (const roleId of visibleRoles) {
      initialRoleOrders[roleId] = getEffectiveMenuSortOrder(item, roleId);
    }
    setSelectedRoleIds(visibleRoles);
    setRoleSortOrders(initialRoleOrders);
    setFormState({
      name: item.name,
      menuKey: item.menuKey,
      route: item.route,
      parentId: item.parentId || ROOT_PARENT_ID,
      icon: item.icon || 'circle',
      sortOrder: Number(item.sortOrder ?? 1),
      isActive: item.isActive !== false,
      autoGrantSuperAdmin: visibleRoles.includes(SUPER_ADMIN_ROLE_ID),
    });
    focusNameField();
  }

  function startAddSubmenu(parentItem) {
    setFeedback(null);
    sortOrderTouchedRef.current = false;
    roleOrderTouchedRef.current = new Set();
    setEditingId(null);
    const parentRoles = (roleVisibilityByMenuId[parentItem.menuId] || []).map(
      (r) => r.roleId
    );
    const nextSelected =
      parentRoles.length > 0 ? parentRoles : [SUPER_ADMIN_ROLE_ID];
    const nextRoleOrders = {};
    for (const roleId of nextSelected) {
      nextRoleOrders[roleId] = getNextSortOrder(
        menus,
        parentItem.menuId,
        roleId,
        roleMatrices
      );
    }
    setSelectedRoleIds(nextSelected);
    setRoleSortOrders(nextRoleOrders);
    setFormState({
      name: '',
      menuKey: `${parentItem.menuKey}.`,
      route: `${parentItem.route === '/' ? '' : parentItem.route}/`,
      parentId: parentItem.menuId,
      icon: 'circle',
      sortOrder: getNextSortOrder(menus, parentItem.menuId),
      isActive: true,
      autoGrantSuperAdmin: true,
    });
    focusNameField();
  }

  function toggleRoleSelection(roleId) {
    setSelectedRoleIds((prev) => {
      const exists = prev.includes(roleId);
      const next = exists ? prev.filter((id) => id !== roleId) : [...prev, roleId];
      if (!exists) {
        const defaultOrder = sortOrderTouchedRef.current
          ? Number(formState.sortOrder) || 1
          : getNextSortOrder(menus, formState.parentId, roleId, roleMatrices);
        setRoleSortOrders((orders) => ({ ...orders, [roleId]: defaultOrder }));
      } else {
        roleOrderTouchedRef.current.delete(roleId);
      }
      return next;
    });
  }

  function handleRoleOrderChange(roleId, rawValue) {
    roleOrderTouchedRef.current.add(roleId);
    setRoleSortOrders((prev) => ({ ...prev, [roleId]: rawValue }));
    if (
      selectedRoleIds.length === 1 &&
      selectedRoleIds[0] === roleId &&
      !sortOrderTouchedRef.current
    ) {
      setFormState((prev) => ({ ...prev, sortOrder: rawValue }));
    }
  }

  async function syncRoleVisibilityForMenu(
    menuId,
    targetRoleIds,
    skipSuperAdminAutoGranted
  ) {
    if (!canEditMatrix || activeRoles.length === 0) return;

    const targetSet = new Set(targetRoleIds);
    for (const role of activeRoles) {
      if (skipSuperAdminAutoGranted && role.roleId === SUPER_ADMIN_ROLE_ID) {
        continue;
      }

      const currentMatrix = { ...(roleMatrices[role.roleId] || {}) };
      const currentPerms = Array.isArray(currentMatrix[menuId])
        ? [...currentMatrix[menuId]]
        : [];
      const currentlyHasView = currentPerms.includes('view');
      const shouldHaveView = targetSet.has(role.roleId);
      if (currentlyHasView === shouldHaveView) continue;

      if (shouldHaveView) {
        currentMatrix[menuId] = Array.from(new Set(['view', ...currentPerms])).sort();
      } else {
        delete currentMatrix[menuId];
      }

      await updateRolePermissionsMatrix(role.roleId, { matrix: currentMatrix });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const payloadRoleOrders = {};
      if (canEditMatrix && activeRoles.length > 0) {
        for (const roleId of selectedRoleIds) {
          const val = Number(roleSortOrders[roleId] ?? formState.sortOrder);
          payloadRoleOrders[roleId] = Number.isFinite(val) && val >= 1 ? val : 1;
        }
      }

      const basePayload = {
        name: formState.name.trim(),
        menuKey: formState.menuKey.trim(),
        route: formState.route.trim(),
        parentId: formState.parentId || ROOT_PARENT_ID,
        icon: formState.icon,
        sortOrder: Number(formState.sortOrder),
        ...(canEditMatrix && activeRoles.length > 0
          ? { roleSortOrders: payloadRoleOrders }
          : {}),
      };

      if (editingId) {
        const res = await updateRbacMenu(editingId, {
          ...basePayload,
          ...(isSuperAdmin ? { isActive: Boolean(formState.isActive) } : {}),
        });
        await syncRoleVisibilityForMenu(editingId, selectedRoleIds, false);
        setFeedback({
          type: 'success',
          text: res.message || `Updated "${formState.name}" successfully.`,
        });
      } else {
        const includeSuperAdmin = isSuperAdmin
          ? selectedRoleIds.includes(SUPER_ADMIN_ROLE_ID) &&
            formState.autoGrantSuperAdmin
          : true;
        const res = await createRbacMenu({
          ...basePayload,
          isActive: isSuperAdmin ? Boolean(formState.isActive) : true,
          autoGrantSuperAdmin: includeSuperAdmin,
        });
        const createdMenuId = res.data?.menuId;
        if (createdMenuId && canEditMatrix) {
          await syncRoleVisibilityForMenu(
            createdMenuId,
            selectedRoleIds,
            includeSuperAdmin
          );
        }
        setFeedback({
          type: 'success',
          text:
            res.message ||
            `Created "${formState.name}" and added it to your navigation.`,
        });
      }

      const latestMenus = await loadMenus();
      resetForm(ROOT_PARENT_ID, latestMenus);
      await refreshAuthorization({ silent: true, force: true });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(item) {
    if (!isSuperAdmin) return;
    setBusyId(item.menuId);
    setFeedback(null);
    try {
      const nextActive = item.isActive === false;
      const res = nextActive
        ? await updateRbacMenu(item.menuId, { isActive: true })
        : await deactivateRbacMenu(item.menuId);
      setFeedback({
        type: 'success',
        text:
          res.message ||
          `${item.name} is now ${nextActive ? 'Active' : 'Inactive'}.`,
      });
      await loadMenus();
      await refreshAuthorization({ silent: true, force: true });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item) {
    if (!isSuperAdmin || !canDelete) return;
    if (PROTECTED_DELETE_MENU_KEYS.has(item.menuKey)) return;

    const confirmMessage =
      item.childCount > 0
        ? `Delete "${item.name}"? Its ${item.childCount} submenu(s) will move up and its role permissions will be removed.`
        : `Delete menu "${item.name}" (${item.menuKey})? This action cannot be undone.`;

    if (!window.confirm(confirmMessage)) return;

    setBusyId(item.menuId);
    setFeedback(null);
    try {
      const res = await deleteRbacMenu(item.menuId);
      const latestMenus = await loadMenus();
      if (editingId === item.menuId) {
        resetForm(ROOT_PARENT_ID, latestMenus);
      }
      await refreshAuthorization({ silent: true, force: true });
      setFeedback({
        type: 'success',
        text: res.message || `Deleted "${item.name}" successfully.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  const showForm = editingId ? canEdit : canCreate;

  return (
    <div className="space-y-6">
      <div className="epfo-surface grid gap-3 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-xs md:grid-cols-3">
        <div className="rounded-xl bg-[#F4F6FC] p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#312E81]">
            1. Add Header Menu or Submenu
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Select <code>ROOT</code> for a top-level header item, or pick a parent / click{' '}
            <strong>+ Submenu</strong> on any row to add a submenu.
          </p>
        </div>
        <div className="rounded-xl bg-[#F4F6FC] p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#312E81]">
            2. Edit Existing Header &amp; Submenus
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Click <strong>Edit</strong> on any menu or submenu row to rename it, change its route/icon, or adjust its sort order.
          </p>
        </div>
        <div className="rounded-xl bg-[#F4F6FC] p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#312E81]">
            {isSuperAdmin ? '3. Role Visibility & Matrix' : '3. Instant Portal Sync'}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {isSuperAdmin ? (
              <>
                Choose which sides see each menu below, or fine-tune permissions in{' '}
                <Link to="/admin/permissions" className="font-semibold text-[#312E81] underline">
                  Permission Management &rarr;
                </Link>
              </>
            ) : (
              'Every header menu item or submenu you add is automatically added to your navigation bar and sidebar.'
            )}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {showForm && (
          <div className="xl:col-span-4">
            <MenuFormPanel
              editingId={editingId}
              selectedParent={selectedParent}
              isSuperAdmin={isSuperAdmin}
              canEditMatrix={canEditMatrix}
              activeRoles={activeRoles}
              menus={menus}
              roleMatrices={roleMatrices}
              parentOptions={parentOptions}
              formState={formState}
              setFormState={setFormState}
              selectedRoleIds={selectedRoleIds}
              roleSortOrders={roleSortOrders}
              submitting={submitting}
              nameInputRef={nameInputRef}
              superAdminRoleId={SUPER_ADMIN_ROLE_ID}
              protectedSuperAdminMenuKeys={PROTECTED_SUPER_ADMIN_MENU_KEYS}
              getNextSortOrder={getNextSortOrder}
              onParentChange={(nextParent) => {
                sortOrderTouchedRef.current = false;
                roleOrderTouchedRef.current = new Set();
                setFormState((prev) => {
                  const suggested = !editingId
                    ? suggestSlugAndRoute(menus, prev.name, nextParent)
                    : null;
                  return {
                    ...prev,
                    parentId: nextParent,
                    sortOrder: editingId
                      ? prev.sortOrder
                      : getNextSortOrder(menus, nextParent),
                    ...(suggested && prev.name.trim() ? suggested : {}),
                  };
                });
              }}
              onNameChange={(nextName) => {
                setFormState((prev) => {
                  if (editingId) return { ...prev, name: nextName };
                  const suggested = suggestSlugAndRoute(menus, nextName, prev.parentId);
                  return {
                    ...prev,
                    name: nextName,
                    menuKey: suggested.menuKey,
                    route: suggested.route,
                  };
                });
              }}
              onGlobalOrderChange={(nextOrder) => {
                sortOrderTouchedRef.current = true;
                setFormState((prev) => ({ ...prev, sortOrder: nextOrder }));
                setRoleSortOrders((prev) => {
                  const updated = { ...prev };
                  for (const roleId of selectedRoleIds) {
                    if (!roleOrderTouchedRef.current.has(roleId)) {
                      updated[roleId] = nextOrder;
                    }
                  }
                  return updated;
                });
              }}
              onToggleRoleSelection={toggleRoleSelection}
              onRoleOrderChange={handleRoleOrderChange}
              onSubmit={handleSubmit}
              onReset={() => resetForm(ROOT_PARENT_ID)}
            />
          </div>
        )}

        <div className={showForm ? 'xl:col-span-8' : 'xl:col-span-12'}>
          <div className="space-y-4">
            <AlertMessage type={feedback?.type} message={feedback?.text} />
            <AlertMessage type="error" message={error} />

            <MenuCatalogueTable
              loading={loading}
              menus={menus}
              filteredRows={filteredRows}
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              onRefresh={loadMenus}
              canViewMatrix={canViewMatrix}
              activeRoles={activeRoles}
              navPreviewRoleId={navPreviewRoleId}
              onNavPreviewChange={setNavPreviewRoleId}
              roleVisibilityByMenuId={roleVisibilityByMenuId}
              busyId={busyId}
              canCreate={canCreate}
              canEdit={canEdit}
              canDelete={canDelete}
              isSuperAdmin={isSuperAdmin}
              protectedDeleteMenuKeys={PROTECTED_DELETE_MENU_KEYS}
              onAddSubmenu={startAddSubmenu}
              onEdit={startEdit}
              onToggleActive={handleToggleActive}
              onDelete={handleDelete}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MenuManagement() {
  return (
    <PermissionGuard menuKey="administration.menus" permissionCode="view">
      <MenuManagementContent />
    </PermissionGuard>
  );
}
