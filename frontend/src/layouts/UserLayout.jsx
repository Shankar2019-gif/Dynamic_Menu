import { Outlet, useLocation } from 'react-router-dom';
import UserHeader from '../components/UserHeader.jsx';
import UserFooter from '../components/UserFooter.jsx';
import { useMenus } from '../hooks/useMenus.js';

function normalizeRoutePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export default function UserLayout() {
  const { menus, loading, refreshing, error, refreshMenus } = useMenus({
    activeOnly: true,
    refreshOnFocus: true,
  });
  const { pathname } = useLocation();
  const normalizedPath = normalizeRoutePath(pathname);

  // Exclude admin routes at the User Portal boundary.
  const activeMenus = menus.filter(
    (item) => item.path !== '/admin' && !item.path?.startsWith('/admin/')
  );

  const currentMenu = activeMenus.find(
    (item) => normalizeRoutePath(item.path) === normalizedPath
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#FFF7EB] text-stone-900">
      <UserHeader menus={activeMenus} loading={loading} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <Outlet
          context={{
            activeMenus,
            currentMenu,
            loading,
            refreshing,
            error,
            refreshMenus,
          }}
        />
      </main>

      <UserFooter menus={activeMenus} />
    </div>
  );
}
