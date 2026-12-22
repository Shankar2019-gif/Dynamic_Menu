import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  fetchRegisteredUsers,
  provisionAdminAccount,
} from '../api/authApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

const ROLE_BADGE_MAP = {
  user: 'bg-[#F9F0E0] text-stone-800 border border-stone-300',
  admin: 'bg-stone-900 text-[#FFF7EB]',
  superadmin: 'bg-[#A2AB73]/30 text-stone-950 border border-[#8e9760]',
};

export default function AdminDashboard() {
  const { menus, loading, theme } = useOutletContext();
  const { adminUser: user, isSuperAdmin } = useAuth();

  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState(null);

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState('admin');
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [staffFeedback, setStaffFeedback] = useState(null);

  const loadUsers = useCallback(async () => {
    if (!isSuperAdmin) return;
    setUsersLoading(true);
    setUsersError(null);
    try {
      const items = await fetchRegisteredUsers();
      setRegisteredUsers(items);
    } catch (err) {
      setUsersError(err.message);
    } finally {
      setUsersLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleProvisionAccount(e) {
    e.preventDefault();
    setCreatingStaff(true);
    setStaffFeedback(null);

    try {
      const res = await provisionAdminAccount({
        name: staffName,
        email: staffEmail,
        password: staffPassword,
        role: staffRole,
      });
      setStaffFeedback({
        type: 'info',
        text: res.message || `Created ${staffRole} account.`,
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      setStaffRole('admin');
      await loadUsers();
    } catch (err) {
      setStaffFeedback({ type: 'error', text: err.message });
    } finally {
      setCreatingStaff(false);
    }
  }

  const totalCount = menus.length;
  const activeCount = menus.filter((item) => item.isActive !== false).length;
  const hiddenCount = totalCount - activeCount;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Total Menu Items
          </div>
          <div className="mt-1.5 text-3xl font-bold text-stone-900">
            {loading ? '...' : totalCount}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Visible in Header
          </div>
          <div className={`mt-1.5 text-3xl font-bold ${theme.statAccentClass}`}>
            {loading ? '...' : activeCount}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Hidden Items
          </div>
          <div className="mt-1.5 text-3xl font-bold text-stone-600">
            {loading ? '...' : hiddenCount}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-lg font-bold text-stone-900">
            Shiwansh Solution &middot; {theme.portalName}
          </h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
              ROLE_BADGE_MAP[user?.role] || ROLE_BADGE_MAP.admin
            }`}
          >
            {user?.role}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Signed in as <strong>{user?.name}</strong>.{' '}
          {isSuperAdmin
            ? 'Manage navigation links, add team accounts, and review registered users.'
            : 'Add, reorder, or toggle the navigation links shown in the website header.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/admin/menus"
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${theme.primaryBtnClass}`}
          >
            Manage Menus
          </Link>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${theme.secondaryBtnClass}`}
          >
            View Website
          </a>
        </div>
      </div>

      {isSuperAdmin && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-bold text-stone-900">
              Create Team Account
            </h3>
            <p className="mt-1 text-xs text-stone-500">
              Add an admin, superadmin, or user account.
            </p>

            {staffFeedback && (
              <div
                className={`mt-4 rounded-xl border px-3.5 py-2.5 text-sm ${
                  staffFeedback.type === 'error'
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-[#A2AB73] bg-[#F9F0E0] text-stone-900'
                }`}
              >
                {staffFeedback.text}
              </div>
            )}

            <form
              onSubmit={handleProvisionAccount}
              className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
            >
              <div>
                <label
                  htmlFor="staff-name"
                  className="mb-1 block text-xs font-semibold text-stone-700"
                >
                  Full Name
                </label>
                <input
                  id="staff-name"
                  type="text"
                  required
                  minLength={2}
                  placeholder="Team member name"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className={`w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 outline-none ${theme.inputFocusClass}`}
                />
              </div>

              <div>
                <label
                  htmlFor="staff-email"
                  className="mb-1 block text-xs font-semibold text-stone-700"
                >
                  Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  placeholder="name@shiwanshsolution.com"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  className={`w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 outline-none ${theme.inputFocusClass}`}
                />
              </div>

              <div>
                <label
                  htmlFor="staff-password"
                  className="mb-1 block text-xs font-semibold text-stone-700"
                >
                  Password
                </label>
                <PasswordInput
                  id="staff-password"
                  required
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className={`w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 outline-none ${theme.inputFocusClass}`}
                />
              </div>

              <div>
                <label
                  htmlFor="staff-role"
                  className="mb-1 block text-xs font-semibold text-stone-700"
                >
                  Role
                </label>
                <select
                  id="staff-role"
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value)}
                  className={`w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none ${theme.inputFocusClass}`}
                >
                  <option value="admin">admin</option>
                  <option value="superadmin">superadmin</option>
                  <option value="user">user</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creatingStaff}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${theme.primaryBtnClass}`}
              >
                {creatingStaff ? 'Creating...' : 'Create Account'}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-stone-900">
                Accounts ({registeredUsers.length})
              </h3>
              <button
                type="button"
                onClick={loadUsers}
                disabled={usersLoading}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${theme.secondaryBtnClass}`}
              >
                {usersLoading ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {usersError && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {usersError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 bg-[#F9F0E0]/60 text-xs font-semibold uppercase tracking-wider text-stone-600">
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {usersLoading && registeredUsers.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="px-4 py-5 text-stone-500">
                        Loading accounts...
                      </td>
                    </tr>
                  ) : registeredUsers.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="px-4 py-5 text-stone-500">
                        No accounts found.
                      </td>
                    </tr>
                  ) : (
                    registeredUsers.map((account) => (
                      <tr
                        key={account.userId || account.email}
                        className="hover:bg-[#FFF7EB]/70"
                      >
                        <td className="px-4 py-3 font-medium text-stone-900">
                          {account.name}
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          {account.email}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                              ROLE_BADGE_MAP[account.role] || ROLE_BADGE_MAP.user
                            }`}
                          >
                            {account.role}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
