import { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import EpfoFooter from '../components/EpfoFooter.jsx';
import EpfoHeader from '../components/EpfoHeader.jsx';
import PortalLoginScreen from '../components/PortalLoginScreen.jsx';
import PortalSidebar from '../components/PortalSidebar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { normalizeRoutePath } from '../utils/menuTree.js';

const STATIC_TITLES = {
  '/dashboard': 'Operations Dashboard',
  '/admin': 'Administration Overview',
  '/admin/users': 'User Management',
  '/admin/roles': 'Role Management',
  '/admin/menus': 'Menu Management',
  '/admin/permissions': 'Permission Management',
  '/admin/audit-logs': 'RBAC Audit Logs',
};

export default function PortalLayout({ defaultRoleHint }) {
  const {
    user,
    roles,
    menus,
    flatMenus,
    loading,
    authError,
    isAuthenticated,
    findMenuByRoute,
  } = useAuth();
  const { pathname } = useLocation();
  const normalizedPathname = normalizeRoutePath(pathname);

  const inferredRoleHint =
    defaultRoleHint ||
    (normalizedPathname.startsWith('/superadmin')
      ? 'superadmin'
      : normalizedPathname.startsWith('/admin')
        ? 'admin'
        : 'employee');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return (
        window.localStorage.getItem('shiwansh_sidebar_collapsed') === 'true'
      );
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [normalizedPathname]);

  function toggleSidebarCollapse() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('shiwansh_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  const currentMenu = useMemo(
    () => findMenuByRoute(normalizedPathname),
    [findMenuByRoute, normalizedPathname]
  );

  if (loading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F4F6FC]">
        <EpfoHeader />
        <main
          id="main-content"
          className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-8"
        >
          <PortalLoginScreen
            loading={loading}
            defaultRoleHint={inferredRoleHint}
          />
        </main>
        <EpfoFooter />
      </div>
    );
  }

  const pageTitle =
    currentMenu?.name ||
    STATIC_TITLES[normalizedPathname] ||
    'UPVC Enterprise Workspace';

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6FC]">
      <EpfoHeader
        showSidebarToggle
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebarCollapse={toggleSidebarCollapse}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
      />

      <div className="flex min-h-0 flex-1">
        <PortalSidebar
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main
          id="main-content"
          className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          {/* EPFO-styled Breadcrumb & Page Title Bar */}
          <div className="epfo-surface mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
            <div>
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
              >
                <Link to="/" className="hover:text-[#312E81]">
                  Portal Home
                </Link>
                <span>/</span>
                {currentMenu?.parentName && (
                  <>
                    <Link
                      to={currentMenu.parentRoute || '/dashboard'}
                      className="hover:text-[#312E81]"
                    >
                      {currentMenu.parentName}
                    </Link>
                    <span>/</span>
                  </>
                )}
                <span className="font-semibold text-[#312E81]">
                  {pageTitle}
                </span>
              </nav>
              <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
                {pageTitle}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentMenu?.menuKey && (
                <span className="rounded-lg border border-indigo-200 bg-[#EEF0FA] px-3 py-1 font-mono text-xs font-semibold text-[#312E81]">
                  {currentMenu.menuKey}
                </span>
              )}
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                {roles.map((r) => r.name).join(', ') || user?.role}
              </span>
            </div>
          </div>

          {authError && (
            <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {authError}
            </div>
          )}

          <Outlet
            context={{
              user,
              roles,
              menus,
              flatMenus,
              currentMenu,
            }}
          />
        </main>
      </div>

      <EpfoFooter />
    </div>
  );
}
