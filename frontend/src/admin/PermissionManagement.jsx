import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  fetchPermissionActions,
  fetchRbacMenus,
  fetchRolePermissionsMatrix,
  fetchRoles,
  updateRolePermissionsMatrix,
} from '../api/rbacApi.js';
import AlertMessage from '../components/AlertMessage.jsx';
import MenuIcon from '../components/MenuIcon.jsx';
import PermissionGuard from '../components/PermissionGuard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { filterFlattenedMenus } from '../utils/menuTree.js';
import PermissionActionsTab from './PermissionActionsTab.jsx';

function PermissionManagementContent() {
  const { can, refreshAuthorization } = useAuth();
  const canEditMatrix = can('administration.permissions', 'edit');
  const canCreateAction = can('administration.permissions', 'create');

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('matrix');

  const [roles, setRoles] = useState([]);
  const [menus, setMenus] = useState([]);
  const [actions, setActions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(
    () => searchParams.get('roleId') || 'role-employee'
  );

  const [matrix, setMatrix] = useState({});
  const [baselineMatrix, setBaselineMatrix] = useState({});
  const [menuFilter, setMenuFilter] = useState('');

  const [loadingBase, setLoadingBase] = useState(true);
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadBaseCatalogue = useCallback(async () => {
    setLoadingBase(true);
    setError(null);
    try {
      const [rolesList, menusList, actionsList] = await Promise.all([
        fetchRoles(),
        fetchRbacMenus(),
        fetchPermissionActions(),
      ]);
      setRoles(rolesList);
      setMenus(menusList);
      setActions(actionsList);

      if (
        rolesList.length > 0 &&
        !rolesList.some((r) => r.roleId === selectedRoleId)
      ) {
        setSelectedRoleId(rolesList[0].roleId);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingBase(false);
    }
  }, [selectedRoleId]);

  useEffect(() => {
    loadBaseCatalogue();
  }, [loadBaseCatalogue]);

  const loadRoleMatrix = useCallback(async (roleId) => {
    if (!roleId) return;
    setLoadingMatrix(true);
    setError(null);
    try {
      const res = await fetchRolePermissionsMatrix(roleId);
      const nextMatrix = res.matrix || {};
      setMatrix(nextMatrix);
      setBaselineMatrix(nextMatrix);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMatrix(false);
    }
  }, []);

  useEffect(() => {
    if (selectedRoleId) {
      loadRoleMatrix(selectedRoleId);
    }
  }, [selectedRoleId, loadRoleMatrix]);

  function handleSelectRole(roleId) {
    setFeedback(null);
    setSelectedRoleId(roleId);
    setSearchParams({ roleId });
  }

  const hierarchicalMenus = useMemo(
    () => filterFlattenedMenus(menus, menuFilter),
    [menus, menuFilter]
  );

  const isDirty = useMemo(
    () => JSON.stringify(matrix) !== JSON.stringify(baselineMatrix),
    [matrix, baselineMatrix]
  );

  function toggleCell(menuId, permissionCode) {
    if (!canEditMatrix) return;
    setMatrix((prev) => {
      const current = new Set(prev[menuId] || []);
      if (current.has(permissionCode)) {
        current.delete(permissionCode);
      } else {
        current.add(permissionCode);
      }
      const next = { ...prev };
      if (current.size === 0) {
        delete next[menuId];
      } else {
        next[menuId] = Array.from(current).sort();
      }
      return next;
    });
  }

  function toggleRowAll(menuId) {
    if (!canEditMatrix) return;
    const allCodes = actions.map((a) => a.permissionCode);
    const hasAll = (matrix[menuId] || []).length === allCodes.length;
    setMatrix((prev) => {
      const next = { ...prev };
      if (hasAll) {
        delete next[menuId];
      } else {
        next[menuId] = [...allCodes].sort();
      }
      return next;
    });
  }

  function toggleColumnView() {
    if (!canEditMatrix) return;
    const visibleIds = hierarchicalMenus.map((m) => m.menuId);
    const allHaveView = visibleIds.every((id) =>
      (matrix[id] || []).includes('view')
    );

    setMatrix((prev) => {
      const next = { ...prev };
      for (const id of visibleIds) {
        const current = new Set(next[id] || []);
        if (allHaveView) {
          current.delete('view');
        } else {
          current.add('view');
        }
        if (current.size === 0) {
          delete next[id];
        } else {
          next[id] = Array.from(current).sort();
        }
      }
      return next;
    });
  }

  async function handleSaveMatrix() {
    setSavingMatrix(true);
    setFeedback(null);
    try {
      const res = await updateRolePermissionsMatrix(selectedRoleId, { matrix });
      const updated = res.matrix || {};
      setMatrix(updated);
      setBaselineMatrix(updated);
      setFeedback({
        type: 'success',
        text: res.message || 'Role permission matrix updated successfully.',
      });
      await refreshAuthorization({ silent: true });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSavingMatrix(false);
    }
  }

  const totalGrants = Object.values(matrix).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="epfo-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('matrix')}
            className={`rounded-full border px-5 py-2 text-xs font-semibold transition ${
              activeTab === 'matrix'
                ? 'epfo-keep-color border-[#312E81] bg-[#312E81] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-[#312E81]'
            }`}
          >
            Role Permission Matrix
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('actions')}
            className={`rounded-full border px-5 py-2 text-xs font-semibold transition ${
              activeTab === 'actions'
                ? 'epfo-keep-color border-[#312E81] bg-[#312E81] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-[#312E81]'
            }`}
          >
            Permission Actions ({actions.length})
          </button>
        </div>

        <div className="text-xs text-slate-600">
          Selected Role Grants:{' '}
          <strong className="text-[#312E81]">{totalGrants}</strong>
        </div>
      </div>

      <AlertMessage type={feedback?.type} message={feedback?.text} />
      <AlertMessage type="error" message={error} />

      {activeTab === 'matrix' ? (
        <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-[#F4F6FC] px-5 py-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Target Role
                </label>
                <select
                  value={selectedRoleId}
                  onChange={(e) => handleSelectRole(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#312E81]"
                >
                  {roles.map((r) => (
                    <option key={r.roleId} value={r.roleId}>
                      {r.name} ({r.status || 'ACTIVE'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Filter Menus
                </label>
                <input
                  type="search"
                  value={menuFilter}
                  onChange={(e) => setMenuFilter(e.target.value)}
                  placeholder="Search menu or key..."
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-[#312E81]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {canEditMatrix && (
                <>
                  <button
                    type="button"
                    onClick={toggleColumnView}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Toggle All &quot;View&quot;
                  </button>
                  {isDirty && (
                    <button
                      type="button"
                      onClick={() => setMatrix(baselineMatrix)}
                      className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800"
                    >
                      Discard Changes
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!isDirty || savingMatrix || loadingMatrix}
                    onClick={handleSaveMatrix}
                    className="epfo-keep-color rounded-xl bg-[#312E81] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#252269] disabled:opacity-50"
                  >
                    {savingMatrix
                      ? 'Saving Matrix...'
                      : isDirty
                        ? 'Save Matrix Changes'
                        : 'Saved'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="max-h-[68vh] overflow-auto">
            {loadingBase || loadingMatrix ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Loading permission matrix...
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="min-w-64 px-4 py-3.5">UPVC Menu / Submenu</th>
                    {actions.map((act) => (
                      <th
                        key={act.permissionCode}
                        title={act.description}
                        className="px-2.5 py-3.5 text-center"
                      >
                        {act.name}
                      </th>
                    ))}
                    {canEditMatrix && (
                      <th className="px-3 py-3.5 text-center">Row</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {hierarchicalMenus.map((menu) => {
                    const rowPerms = matrix[menu.menuId] || [];
                    const allChecked =
                      actions.length > 0 && rowPerms.length === actions.length;

                    return (
                      <tr
                        key={menu.menuId}
                        className={
                          menu.depth === 0
                            ? 'bg-[#EEF0FA]/40 hover:bg-[#EEF0FA]/70'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="px-4 py-2.5">
                          <div
                            className="flex items-center gap-2"
                            style={{ paddingLeft: `${menu.depth * 18}px` }}
                          >
                            {menu.depth > 0 && (
                              <span className="text-slate-400">└</span>
                            )}
                            <MenuIcon
                              name={menu.icon}
                              className="h-3.5 w-3.5 text-[#312E81]"
                            />
                            <div>
                              <div
                                className={
                                  menu.depth === 0
                                    ? 'font-bold text-slate-900'
                                    : 'font-medium text-slate-800'
                                }
                              >
                                {menu.name}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {menu.menuKey}
                              </div>
                            </div>
                          </div>
                        </td>

                        {actions.map((act) => (
                          <td
                            key={act.permissionCode}
                            className="px-2.5 py-2.5 text-center"
                          >
                            <input
                              type="checkbox"
                              disabled={!canEditMatrix}
                              checked={rowPerms.includes(act.permissionCode)}
                              onChange={() =>
                                toggleCell(menu.menuId, act.permissionCode)
                              }
                              aria-label={`${menu.name} ${act.name}`}
                              className="h-4 w-4 cursor-pointer accent-[#312E81] disabled:cursor-not-allowed"
                            />
                          </td>
                        ))}

                        {canEditMatrix && (
                          <td className="px-3 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => toggleRowAll(menu.menuId)}
                              className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-[#312E81] hover:text-[#312E81]"
                            >
                              {allChecked ? 'Clear' : 'All'}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        <PermissionActionsTab
          actions={actions}
          canCreateAction={canCreateAction}
          onCreated={loadBaseCatalogue}
          onFeedback={setFeedback}
        />
      )}
    </div>
  );
}

export default function PermissionManagement() {
  return (
    <PermissionGuard menuKey="administration.permissions" permissionCode="view">
      <PermissionManagementContent />
    </PermissionGuard>
  );
}
