import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import AdminSidebar from '../components/AdminSidebar.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { getPortalTheme } from '../config/portalThemes.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMenus } from '../hooks/useMenus.js';

function getAdminPageTitle(pathname, isSuperAdmin) {
  if (pathname === '/admin' || pathname === '/admin/') {
    return isSuperAdmin ? 'Super Admin Overview' : 'Admin Overview';
  }
  if (pathname === '/admin/menus' || pathname === '/admin/menus/') {
    return 'Menu Management';
  }
  return 'Page Not Found';
}

function AdminLoginScreen({ adminLoading, loginAdmin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (adminLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF7EB] p-6">
        <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-medium text-stone-600">
            Checking access...
          </p>
        </div>
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await loginAdmin({ email, password });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF7EB] p-6">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="border-b border-stone-200 bg-[#F9F0E0] px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-600">
            Shiwansh Solution
          </p>
          <h1 className="mt-1 text-2xl font-bold text-stone-900">
            Admin Sign In
          </h1>
          <p className="mt-1 text-xs text-stone-600">
            Sign in with your Admin or Super Admin credentials to open the
            dashboard and menu management.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-login-email"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-700"
            >
              Email Address
            </label>
            <input
              id="admin-login-email"
              type="email"
              required
              placeholder="admin@shiwanshsolution.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-[#8e9760] focus:ring-2 focus:ring-[#A2AB73]/35"
            />
          </div>

          <div>
            <label
              htmlFor="admin-login-password"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-700"
            >
              Password
            </label>
            <PasswordInput
              id="admin-login-password"
              required
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-[#8e9760] focus:ring-2 focus:ring-[#A2AB73]/35"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl border border-[#8e9760] bg-[#A2AB73] px-5 py-2.5 text-sm font-semibold text-stone-950 transition hover:bg-[#919a63] disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
            <Link
              to="/"
              className="rounded-xl border border-stone-300 bg-[#F9F0E0] px-4 py-2.5 text-sm font-semibold text-stone-800 transition hover:bg-[#A2AB73] hover:text-stone-950"
            >
              Back to Home
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

function ProtectedAdminShell({ role }) {
  const { menus, loading, refreshing, error, refreshMenus } = useMenus({
    activeOnly: false,
    refreshOnFocus: false,
  });
  const { pathname } = useLocation();
  const theme = getPortalTheme(role);
  const pageTitle = getAdminPageTitle(pathname, role === 'superadmin');

  return (
    <div
      className={`flex min-h-screen flex-col md:flex-row ${theme.workspaceClass}`}
    >
      <AdminSidebar theme={theme} />

      <main className="flex min-w-0 flex-1 flex-col">
        <header
          className={`flex flex-wrap items-center justify-between gap-4 px-6 py-4 ${theme.topbarClass}`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-lg font-bold text-stone-900">{pageTitle}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${theme.topbarBadgeClass}`}
            >
              {theme.portalName}
            </span>
          </div>
        </header>

        <div className="w-full max-w-6xl p-6">
          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <Outlet
            context={{
              menus,
              loading,
              refreshing,
              error,
              refreshMenus,
              theme,
            }}
          />
        </div>
      </main>
    </div>
  );
}

export default function AdminLayout() {
  const { adminUser, adminLoading, isAdmin, loginAdmin } = useAuth();

  if (adminLoading || !isAdmin) {
    return (
      <AdminLoginScreen
        adminLoading={adminLoading}
        loginAdmin={loginAdmin}
      />
    );
  }

  return <ProtectedAdminShell role={adminUser.role} />;
}
