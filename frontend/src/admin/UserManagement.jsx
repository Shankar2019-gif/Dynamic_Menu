import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchPermissionActions,
  fetchRbacMenus,
  fetchRbacUsers,
  fetchRoles,
  fetchUserOverrides,
  updateUserOverrides,
  updateUserStatus,
} from '../api/rbacApi.js';
import AlertMessage from '../components/AlertMessage.jsx';
import MenuIcon from '../components/MenuIcon.jsx';
import PermissionGuard from '../components/PermissionGuard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { AssignRolesModal, CreateUserForm } from './UserAccountModals.jsx';
import UserOverridesModal from './UserOverridesModal.jsx';

function UserManagementContent() {
  const { user: currentUser, can, canAny, refreshAuthorization } = useAuth();

  const canCreate = can('administration.users', 'create');
  const canEdit = can('administration.users', 'edit');
  const canManageOverrides = canAny([
    { menuKey: 'administration.users', permissionCode: 'edit' },
    { menuKey: 'administration.permissions', permissionCode: 'edit' },
  ]);

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUserRoles, setEditingUserRoles] = useState(null);
  const [busyUserId, setBusyUserId] = useState(null);

  const [overrideUser, setOverrideUser] = useState(null);
  const [catalogueMenus, setCatalogueMenus] = useState([]);
  const [permissionActions, setPermissionActions] = useState([]);
  const [overrideSet, setOverrideSet] = useState(() => new Set());
  const [overrideLoading, setOverrideLoading] = useState(false);
  const [savingOverrides, setSavingOverrides] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersList, rolesList] = await Promise.all([
        fetchRbacUsers(),
        fetchRoles(),
      ]);
      setUsers(usersList);
      setRoles(rolesList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeRoles = useMemo(
    () => roles.filter((r) => (r.status || 'ACTIVE') === 'ACTIVE'),
    [roles]
  );

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      const userStatus = (u.status || 'ACTIVE').toUpperCase();
      if (statusFilter !== 'ALL' && userStatus !== statusFilter) return false;
      if (!q) return true;
      const roleText = (u.roles || []).map((r) => r.name).join(' ').toLowerCase();
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        roleText.includes(q)
      );
    });
  }, [users, searchTerm, statusFilter]);

  async function handleToggleStatus(target) {
    const nextStatus =
      (target.status || 'ACTIVE') === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setBusyUserId(target.userId);
    setFeedback(null);
    try {
      const res = await updateUserStatus(target.userId, nextStatus);
      setFeedback({
        type: 'success',
        text: res.message || `Updated status for ${target.email} to ${nextStatus}.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyUserId(null);
    }
  }

  async function openOverridesModal(target) {
    setOverrideUser(target);
    setOverrideLoading(true);
    setFeedback(null);

    try {
      const [overridePayload, menusList, actionsList] = await Promise.all([
        fetchUserOverrides(target.userId),
        catalogueMenus.length ? Promise.resolve(catalogueMenus) : fetchRbacMenus(),
        permissionActions.length
          ? Promise.resolve(permissionActions)
          : fetchPermissionActions(),
      ]);
      setCatalogueMenus(menusList);
      setPermissionActions(actionsList);

      const keys = new Set(
        (overridePayload.data || [])
          .filter((o) => (o.effect || 'DENY') === 'DENY')
          .map((o) => `${o.menuId}#${o.permissionCode}`)
      );
      setOverrideSet(keys);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
      setOverrideUser(null);
    } finally {
      setOverrideLoading(false);
    }
  }

  function toggleOverrideCell(menuId, permissionCode) {
    const key = `${menuId}#${permissionCode}`;
    setOverrideSet((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleSaveOverrides() {
    if (!overrideUser) return;
    setSavingOverrides(true);
    setFeedback(null);

    const menusById = new Map(catalogueMenus.map((m) => [m.menuId, m]));
    const payload = Array.from(overrideSet).map((composite) => {
      const [menuId, permissionCode] = composite.split('#');
      return {
        menuId,
        menuKey: menusById.get(menuId)?.menuKey,
        permissionCode,
        effect: 'DENY',
      };
    });

    try {
      const res = await updateUserOverrides(overrideUser.userId, payload);
      setFeedback({
        type: 'success',
        text: res.message || `Saved DENY overrides for ${overrideUser.email}.`,
      });
      if (overrideUser.userId === currentUser?.userId) {
        await refreshAuthorization({ silent: true });
      }
      setOverrideUser(null);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSavingOverrides(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="epfo-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Enterprise User Accounts &amp; Multi-Role Assignments
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Assign one or more RBAC roles per user, activate/deactivate accounts, or configure explicit DENY exceptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {loading ? 'Refreshing...' : 'Refresh Users'}
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="epfo-keep-color inline-flex items-center gap-1.5 rounded-xl bg-[#312E81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#252269]"
            >
              <MenuIcon name="plus" className="h-4 w-4" />
              <span>{showCreateForm ? 'Close Form' : 'Create User'}</span>
            </button>
          )}
        </div>
      </div>

      <AlertMessage type={feedback?.type} message={feedback?.text} />
      <AlertMessage type="error" message={error} />

      {showCreateForm && canCreate && (
        <CreateUserForm
          activeRoles={activeRoles}
          onCancel={() => setShowCreateForm(false)}
          onFeedback={setFeedback}
          onSuccess={async () => {
            setShowCreateForm(false);
            await loadData();
          }}
        />
      )}

      <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F4F6FC] px-5 py-3.5">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by name, email, or role..."
            className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-[#312E81]"
          />

          <div className="flex items-center gap-2">
            {['ALL', 'ACTIVE', 'INACTIVE'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  statusFilter === st
                    ? 'epfo-keep-color bg-[#312E81] text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:border-[#312E81]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Assigned Roles</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Auth Ver.</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    Loading user directory...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No matching user accounts found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((account) => {
                  const isActive = (account.status || 'ACTIVE') === 'ACTIVE';
                  const isBusy = busyUserId === account.userId;
                  return (
                    <tr
                      key={account.userId || account.email}
                      className="hover:bg-[#F4F6FC]/60"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {account.name}
                          {account.userId === currentUser?.userId && (
                            <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-[#312E81]">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500">{account.email}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {(account.roles || []).length === 0 ? (
                            <span className="text-slate-400">No active role</span>
                          ) : (
                            account.roles.map((r) => (
                              <span
                                key={r.roleId}
                                className="rounded-full bg-[#EEF0FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#312E81]"
                              >
                                {r.name}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {isActive ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-slate-600">
                        v{account.authorizationVersion || 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap justify-end gap-2">
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setFeedback(null);
                                  setEditingUserRoles(account);
                                }}
                                className="rounded-lg border border-indigo-200 bg-[#EEF0FA] px-2.5 py-1.5 font-semibold text-[#312E81] transition hover:bg-[#312E81] hover:text-white"
                              >
                                Assign Roles
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleStatus(account)}
                                className={`rounded-lg border px-2.5 py-1.5 font-semibold transition disabled:opacity-50 ${
                                  isActive
                                    ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                }`}
                              >
                                {isBusy
                                  ? 'Updating...'
                                  : isActive
                                    ? 'Deactivate'
                                    : 'Activate'}
                              </button>
                            </>
                          )}
                          {canManageOverrides && (
                            <button
                              type="button"
                              onClick={() => openOverridesModal(account)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition hover:border-rose-300 hover:text-rose-700"
                            >
                              DENY Overrides
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editingUserRoles && (
        <AssignRolesModal
          targetUser={editingUserRoles}
          activeRoles={activeRoles}
          isSelf={editingUserRoles.userId === currentUser?.userId}
          onClose={() => setEditingUserRoles(null)}
          onFeedback={setFeedback}
          onSaved={async (isSelf) => {
            if (isSelf) await refreshAuthorization({ silent: true });
            setEditingUserRoles(null);
            await loadData();
          }}
        />
      )}

      {overrideUser && (
        <UserOverridesModal
          targetUser={overrideUser}
          loading={overrideLoading}
          saving={savingOverrides}
          menus={catalogueMenus}
          permissionActions={permissionActions}
          overrideSet={overrideSet}
          onToggleCell={toggleOverrideCell}
          onSave={handleSaveOverrides}
          onClose={() => setOverrideUser(null)}
        />
      )}
    </div>
  );
}

export default function UserManagement() {
  return (
    <PermissionGuard menuKey="administration.users" permissionCode="view">
      <UserManagementContent />
    </PermissionGuard>
  );
}
