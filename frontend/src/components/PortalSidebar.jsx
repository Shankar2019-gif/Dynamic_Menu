import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { normalizeRoutePath } from '../utils/menuTree.js';
import MenuIcon from './MenuIcon.jsx';

export default function PortalSidebar({
  collapsed = false,
  mobileOpen = false,
  onCloseMobile,
}) {
  const { user, roles, menus, flatMenus, loading, permissionsByMenuKey } =
    useAuth();
  const { pathname } = useLocation();
  const normalizedPathname = normalizeRoutePath(pathname);
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  // Automatically expand the group matching the active route
  useEffect(() => {
    for (const parent of menus) {
      const parentMatch = normalizeRoutePath(parent.route) === normalizedPathname;
      const childMatch = (parent.children || []).some(
        (child) => normalizeRoutePath(child.route) === normalizedPathname
      );
      if (parentMatch || childMatch) {
        setExpandedIds((prev) => {
          const next = new Set(prev);
          next.add(parent.menuId);
          return next;
        });
      }
    }
  }, [menus, normalizedPathname]);

  function toggleExpand(menuId) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(menuId)) {
        next.delete(menuId);
      } else {
        next.add(menuId);
      }
      return next;
    });
  }

  const totalActionsCount = Object.values(permissionsByMenuKey).reduce(
    (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
    0
  );

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div
        className={`border-b border-slate-200 px-3 py-3 ${
          collapsed ? 'text-center' : ''
        }`}
      >
        <div
          className={`text-[10px] font-bold uppercase tracking-wider text-[#312E81] ${
            collapsed ? 'hidden' : ''
          }`}
        >
          Authorized Workspace
        </div>
        {!collapsed ? (
          <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
            <span>{flatMenus.length} Menus</span>
            <span className="rounded-full bg-[#EEF0FA] px-2 py-0.5 text-[10px] font-semibold text-[#312E81]">
              {totalActionsCount} Grants
            </span>
          </div>
        ) : (
          <span
            title={`${flatMenus.length} authorized menus`}
            className="inline-grid h-7 w-7 place-items-center rounded-lg bg-[#EEF0FA] text-xs font-bold text-[#312E81]"
          >
            {flatMenus.length}
          </span>
        )}
      </div>

      <nav
        aria-label="Authorized module tree"
        className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3"
      >
        {loading && menus.length === 0 ? (
          <div className="px-3 py-4 text-xs text-slate-500">
            Loading authorized menus...
          </div>
        ) : menus.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            No active modules assigned to your role(s). Contact your Super Admin.
          </div>
        ) : (
          menus.map((item) => {
            const targetPath = normalizeRoutePath(item.route);
            const children = item.children || [];
            const hasChildren = children.length > 0;
            const isOwnActive = normalizedPathname === targetPath;
            const isChildActive = children.some(
              (child) => normalizeRoutePath(child.route) === normalizedPathname
            );
            const isExpanded = expandedIds.has(item.menuId);

            if (!hasChildren) {
              return (
                <NavLink
                  key={item.menuId}
                  to={targetPath}
                  onClick={onCloseMobile}
                  title={item.name}
                  className={`flex items-center gap-3 rounded-xl py-2.5 text-xs font-medium transition ${
                    collapsed ? 'justify-center px-2' : 'px-3'
                  } ${
                    isOwnActive
                      ? 'epfo-keep-color bg-[#312E81] font-semibold text-white shadow-xs'
                      : 'text-slate-700 hover:bg-[#EEF0FA] hover:text-[#312E81]'
                  }`}
                >
                  <MenuIcon name={item.icon} className="h-4 w-4" />
                  {!collapsed && <span className="truncate">{item.name}</span>}
                </NavLink>
              );
            }

            return (
              <div key={item.menuId} className="space-y-1">
                <div
                  className={`flex items-center rounded-xl transition ${
                    isOwnActive
                      ? 'epfo-keep-color bg-[#312E81] text-white shadow-xs'
                      : isChildActive
                        ? 'bg-[#EEF0FA] text-[#312E81]'
                        : 'text-slate-700 hover:bg-[#F4F6FC] hover:text-[#312E81]'
                  }`}
                >
                  <NavLink
                    to={targetPath}
                    onClick={onCloseMobile}
                    title={item.name}
                    className={`flex min-w-0 flex-1 items-center gap-3 py-2.5 text-xs font-semibold ${
                      collapsed ? 'justify-center px-2' : 'pl-3 pr-1'
                    }`}
                  >
                    <MenuIcon name={item.icon} className="h-4 w-4" />
                    {!collapsed && <span className="truncate">{item.name}</span>}
                  </NavLink>

                  {!collapsed && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.menuId)}
                      aria-label={`Toggle ${item.name} submenus`}
                      aria-expanded={isExpanded}
                      className="px-2.5 py-2.5 opacity-80 hover:opacity-100"
                    >
                      <svg
                        className={`h-3.5 w-3.5 transition-transform duration-150 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  )}
                </div>

                {!collapsed && isExpanded && (
                  <div className="ml-4 space-y-0.5 border-l-2 border-[#312E81]/20 pl-2.5">
                    {children.map((child) => {
                      const childPath = normalizeRoutePath(child.route);
                      const isSubActive = normalizedPathname === childPath;
                      return (
                        <NavLink
                          key={child.menuId}
                          to={childPath}
                          onClick={onCloseMobile}
                          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
                            isSubActive
                              ? 'bg-[#EEF0FA] font-semibold text-[#312E81]'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-[#312E81]'
                          }`}
                        >
                          <MenuIcon name={child.icon} className="h-3.5 w-3.5" />
                          <span className="truncate">{child.name}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>

      <div className="border-t border-slate-200 p-3">
        {!collapsed && user && (
          <div className="rounded-xl border border-slate-200 bg-[#F4F6FC] p-3 text-xs">
            <div className="truncate font-semibold text-slate-900">
              {user.name}
            </div>
            <div className="truncate text-[11px] text-slate-500">{user.email}</div>
            <div className="mt-2 flex flex-wrap gap-1">
              {roles.map((r) => (
                <span
                  key={r.roleId}
                  className="rounded-full bg-[#312E81] px-2 py-0.5 text-[10px] font-semibold text-white"
                >
                  {r.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <Link
          to="/"
          onClick={onCloseMobile}
          title="Public Portal Home"
          className={`mt-2.5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#312E81] transition hover:bg-[#EEF0FA] ${
            collapsed ? 'px-2' : ''
          }`}
        >
          <MenuIcon name="external" className="h-3.5 w-3.5" />
          {!collapsed && <span>Public Portal Home</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`epfo-surface hidden shrink-0 border-r border-slate-200 bg-white transition-all duration-200 lg:block ${
          collapsed ? 'w-20' : 'w-68'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="epfo-surface relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <span className="text-sm font-bold text-[#312E81]">
                UPVC Workspace
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{sidebarContent}</div>
          </aside>
        </div>
      )}
    </>
  );
}
