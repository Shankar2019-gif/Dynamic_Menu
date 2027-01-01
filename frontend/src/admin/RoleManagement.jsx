import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createRole,
  deleteRole,
  fetchRoles,
  updateRole,
} from '../api/rbacApi.js';
import AlertMessage from '../components/AlertMessage.jsx';
import MenuIcon from '../components/MenuIcon.jsx';
import PermissionGuard from '../components/PermissionGuard.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function RoleManagementContent() {
  const { can, refreshAuthorization } = useAuth();
  const canCreate = can('administration.roles', 'create');
  const canEdit = can('administration.roles', 'edit');
  const canDelete = can('administration.roles', 'delete');
  const canViewMatrix = can('administration.permissions', 'view');

  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [editingRoleId, setEditingRoleId] = useState(null);
  const [roleIdInput, setRoleIdInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [statusInput, setStatusInput] = useState('ACTIVE');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRoles();
      setRoles(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  function resetForm() {
    setEditingRoleId(null);
    setRoleIdInput('');
    setNameInput('');
    setDescInput('');
    setStatusInput('ACTIVE');
  }

  function startEdit(role) {
    setFeedback(null);
    setEditingRoleId(role.roleId);
    setRoleIdInput(role.roleId);
    setNameInput(role.name);
    setDescInput(role.description || '');
    setStatusInput(role.status || 'ACTIVE');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      if (editingRoleId) {
        const res = await updateRole(editingRoleId, {
          name: nameInput,
          description: descInput,
          status: statusInput,
        });
        setFeedback({
          type: 'success',
          text: res.message || `Updated role "${nameInput}".`,
        });
      } else {
        const res = await createRole({
          ...(roleIdInput.trim() ? { roleId: roleIdInput.trim() } : {}),
          name: nameInput,
          description: descInput,
        });
        setFeedback({
          type: 'success',
          text: res.message || `Created role "${nameInput}".`,
        });
      }
      resetForm();
      await loadRoles();
      await refreshAuthorization({ silent: true });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(role) {
    if (!window.confirm(`Delete custom role "${role.name}"?`)) return;
    setBusyId(role.roleId);
    setFeedback(null);
    try {
      const res = await deleteRole(role.roleId);
      setFeedback({
        type: 'success',
        text: res.message || `Deleted role "${role.name}".`,
      });
      await loadRoles();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  const showForm = editingRoleId ? canEdit : canCreate;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Create / Edit Role Card */}
      {showForm && (
        <div className="lg:col-span-4">
          <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="bg-[#312E81] px-5 py-4 text-white">
              <h2 className="text-base font-bold">
                {editingRoleId ? 'Edit Role' : 'Create Custom Role'}
              </h2>
              <p className="mt-0.5 text-xs text-indigo-100">
                Define UPVC roles like Sales Lead, Production Supervisor, or QC Inspector.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Role Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Sales Manager"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#312E81]"
                />
              </div>

              {!editingRoleId && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Role Slug ID (optional)
                  </label>
                  <input
                    type="text"
                    value={roleIdInput}
                    onChange={(e) => setRoleIdInput(e.target.value)}
                    placeholder="Auto-generated if blank (e.g. role-sales-manager)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs outline-none focus:border-[#312E81]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  placeholder="Responsibilities and scope of this role"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs outline-none focus:border-[#312E81]"
                />
              </div>

              {editingRoleId && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={statusInput}
                    onChange={(e) => setStatusInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-[#312E81]"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="epfo-keep-color flex-1 rounded-xl bg-[#312E81] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#252269] disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : editingRoleId
                      ? 'Save Role Changes'
                      : 'Create Role'}
                </button>
                {editingRoleId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Roles Directory */}
      <div className={showForm ? 'lg:col-span-8' : 'lg:col-span-12'}>
        <div className="space-y-4">
          <AlertMessage type={feedback?.type} message={feedback?.text} />
          <AlertMessage type="error" message={error} />

          <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#F4F6FC] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <MenuIcon name="shield" className="h-4 w-4 text-[#312E81]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Roles Catalogue ({roles.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={loadRoles}
                disabled={loading}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700"
              >
                Refresh
              </button>
            </div>

            <div className="divide-y divide-slate-200">
              {loading && roles.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Loading roles...
                </div>
              ) : (
                roles.map((role) => {
                  const isActive = (role.status || 'ACTIVE') === 'ACTIVE';
                  return (
                    <div
                      key={role.roleId}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-[#F4F6FC]/60"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {role.name}
                          </span>
                          <code className="text-[11px]">{role.roleId}</code>
                          {role.isSystem && (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-[#312E81]">
                              System
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {isActive ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {role.description || 'No description provided.'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canViewMatrix && (
                          <Link
                            to={`/admin/permissions?roleId=${encodeURIComponent(role.roleId)}`}
                            className="rounded-lg border border-indigo-200 bg-[#EEF0FA] px-3 py-1.5 text-xs font-semibold text-[#312E81] transition hover:bg-[#312E81] hover:text-white"
                          >
                            Configure Matrix &rarr;
                          </Link>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => startEdit(role)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                        )}
                        {canDelete && !role.isSystem && (
                          <button
                            type="button"
                            disabled={busyId === role.roleId}
                            onClick={() => handleDelete(role)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RoleManagement() {
  return (
    <PermissionGuard menuKey="administration.roles" permissionCode="view">
      <RoleManagementContent />
    </PermissionGuard>
  );
}
