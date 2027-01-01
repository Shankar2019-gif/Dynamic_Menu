import { useState } from 'react';
import { assignUserRoles, createRbacUser } from '../api/rbacApi.js';
import PasswordInput from '../components/PasswordInput.jsx';

function toggleId(list, id) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function CreateUserForm({
  activeRoles,
  onCancel,
  onSuccess,
  onFeedback,
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleIds, setRoleIds] = useState(['role-employee']);
  const [creating, setCreating] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (roleIds.length === 0) {
      onFeedback({ type: 'error', text: 'Select at least one role for the user.' });
      return;
    }
    setCreating(true);
    onFeedback(null);
    try {
      const res = await createRbacUser({ name, email, password, roleIds });
      onFeedback({
        type: 'success',
        text: res.message || `Created account for ${email}.`,
      });
      await onSuccess();
    } catch (err) {
      onFeedback({ type: 'error', text: err.message });
    } finally {
      setCreating(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="epfo-surface rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm"
    >
      <h3 className="text-base font-bold text-[#312E81]">
        Create New RBAC User Account
      </h3>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Full Name
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rajesh Verma"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#312E81]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="rajesh@shiwanshsolution.com"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#312E81]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Initial Password
          </label>
          <PasswordInput
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min 6 characters"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#312E81]"
          />
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-2 text-xs font-semibold text-slate-700">
          Assign Initial Roles (Multi-Role Supported)
        </div>
        <div className="flex flex-wrap gap-2.5">
          {activeRoles.map((role) => {
            const checked = roleIds.includes(role.roleId);
            return (
              <label
                key={role.roleId}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  checked
                    ? 'border-[#312E81] bg-[#EEF0FA] text-[#312E81]'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => setRoleIds((prev) => toggleId(prev, role.roleId))}
                  className="accent-[#312E81]"
                />
                <span>{role.name}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={creating}
          className="epfo-keep-color rounded-xl bg-[#312E81] px-5 py-2 text-xs font-semibold text-white hover:bg-[#252269] disabled:opacity-60"
        >
          {creating ? 'Creating User...' : 'Create User Account'}
        </button>
      </div>
    </form>
  );
}

export function AssignRolesModal({
  targetUser,
  activeRoles,
  isSelf,
  onClose,
  onSaved,
  onFeedback,
}) {
  const [selectedRoleIds, setSelectedRoleIds] = useState(
    () => (Array.isArray(targetUser.roleIds) ? targetUser.roleIds : [])
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (selectedRoleIds.length === 0) {
      onFeedback({
        type: 'error',
        text: 'A user must have at least one assigned role.',
      });
      return;
    }

    setSaving(true);
    onFeedback(null);
    try {
      const res = await assignUserRoles(targetUser.userId, selectedRoleIds);
      onFeedback({
        type: 'success',
        text: res.message || `Updated roles for ${targetUser.email}.`,
      });
      await onSaved(isSelf);
    } catch (err) {
      onFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <form
        onSubmit={handleSubmit}
        className="epfo-surface w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <h3 className="text-base font-bold text-[#312E81]">
          Assign Roles for {targetUser.name}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {targetUser.email} &middot; Effective permissions merge ALLOW grants across all selected active roles.
        </p>

        <div className="mt-4 space-y-2.5">
          {activeRoles.map((role) => {
            const checked = selectedRoleIds.includes(role.roleId);
            return (
              <label
                key={role.roleId}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                  checked
                    ? 'border-[#312E81] bg-[#EEF0FA]'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setSelectedRoleIds((prev) => toggleId(prev, role.roleId))
                  }
                  className="mt-0.5 accent-[#312E81]"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {role.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {role.description || role.roleId}
                  </div>
                </div>
              </label>
            );
          })}
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="epfo-keep-color rounded-xl bg-[#312E81] px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Role Assignments'}
          </button>
        </div>
      </form>
    </div>
  );
}
