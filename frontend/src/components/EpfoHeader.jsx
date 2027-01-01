import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { normalizeRoutePath } from '../utils/menuTree.js';
import HeaderSearchModal from './HeaderSearchModal.jsx';
import MenuIcon from './MenuIcon.jsx';

const PUBLIC_NAV_ITEMS = [
  {
    id: 'about',
    label: 'About UPVC ERP',
    route: '/#about-erp',
    children: [
      { id: 'overview', label: 'Platform Overview', route: '/#about-erp' },
      { id: 'benefits', label: 'Operational Benefits', route: '/#benefits' },
      { id: 'updates', label: 'Latest Updates', route: '/#updates' },
      { id: 'faq', label: 'Role & Access FAQ', route: '/#faq' },
    ],
  },
  {
    id: 'employees',
    label: 'Employee',
    route: '/login?role=employee',
    children: [
      { id: 'emp-login', label: 'Employee Sign In', route: '/login?role=employee' },
      { id: 'emp-dashboard', label: 'Operations Dashboard', route: '/dashboard' },
      { id: 'emp-production', label: 'Production & Cutting List', route: '/production' },
      { id: 'emp-quality', label: 'Quality Inspection', route: '/quality/inspection' },
    ],
  },
  {
    id: 'admin',
    label: 'Admin',
    route: '/login?role=admin',
    children: [
      { id: 'adm-login', label: 'Admin Sign In', route: '/login?role=admin' },
      { id: 'adm-masters', label: 'Master Management', route: '/masters' },
      { id: 'adm-quotes', label: 'Quotation Approvals', route: '/quotations/approval' },
      { id: 'adm-users', label: 'User Management', route: '/admin/users' },
    ],
  },
  {
    id: 'governance',
    label: 'RBAC Governance',
    route: '/login?role=superadmin',
    children: [
      { id: 'sa-login', label: 'Super Admin Sign In', route: '/login?role=superadmin' },
      { id: 'sa-roles', label: 'Role Management', route: '/admin/roles' },
      { id: 'sa-menus', label: 'Menu Catalogue', route: '/admin/menus' },
      { id: 'sa-perms', label: 'Permission Matrix', route: '/admin/permissions' },
      { id: 'sa-audit', label: 'Audit Logs', route: '/admin/audit-logs' },
    ],
  },
  {
    id: 'services',
    label: 'Modules',
    route: '/#modules',
    children: [],
  },
];

export default function EpfoHeader({
  showSidebarToggle = false,
  sidebarCollapsed = false,
  onToggleSidebarCollapse,
  onOpenMobileSidebar,
}) {
  const {
    user,
    roles,
    menus,
    flatMenus,
    isAuthenticated,
    logout,
    rbacRefreshing,
    refreshAuthorization,
  } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const normalizedPathname = normalizeRoutePath(pathname);

  const [fontSizePx, setFontSizePx] = useState(() => {
    try {
      const saved = Number(window.localStorage.getItem('epfo_font_size_px'));
      return saved >= 14 && saved <= 19 ? saved : 16;
    } catch {
      return 16;
    }
  });
  const [highContrast, setHighContrast] = useState(() => {
    try {
      return window.localStorage.getItem('epfo_high_contrast') === 'true';
    } catch {
      return false;
    }
  });

  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const closeTimerRef = useRef(null);
  const navRef = useRef(null);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontSizePx}px`;
    try {
      window.localStorage.setItem('epfo_font_size_px', String(fontSizePx));
    } catch {
      // Ignore storage errors
    }
  }, [fontSizePx]);

  useEffect(() => {
    document.documentElement.classList.toggle('epfo-high-contrast', highContrast);
    try {
      window.localStorage.setItem('epfo_high_contrast', String(highContrast));
    } catch {
      // Ignore storage errors
    }
  }, [highContrast]);

  useEffect(() => {
    setOpenDropdownId(null);
    setMobileMenuOpen(false);
  }, [normalizedPathname]);

  useEffect(() => {
    if (!openDropdownId) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') setOpenDropdownId(null);
    }
    function onPointerDown(e) {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenDropdownId(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openDropdownId]);

  const navItems = useMemo(() => {
    if (!isAuthenticated) {
      return PUBLIC_NAV_ITEMS;
    }
    return menus.map((item) => ({
      id: item.menuId,
      label: item.name,
      route: item.route,
      icon: item.icon,
      children: (item.children || []).map((child) => ({
        id: child.menuId,
        label: child.name,
        route: child.route,
        icon: child.icon,
      })),
    }));
  }, [isAuthenticated, menus]);

  const searchableItems = useMemo(() => {
    if (!isAuthenticated) {
      return PUBLIC_NAV_ITEMS.flatMap((group) => [
        { id: group.id, label: group.label, route: group.route, subtitle: 'Portal Section' },
        ...group.children.map((child) => ({
          id: child.id,
          label: child.label,
          route: child.route,
          subtitle: group.label,
        })),
      ]);
    }
    return flatMenus.map((m) => ({
      id: m.menuId,
      label: m.name,
      route: m.route,
      subtitle: m.parentName ? `${m.parentName} • ${m.menuKey}` : m.menuKey,
    }));
  }, [isAuthenticated, flatMenus]);

  const filteredSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchableItems.slice(0, 10);
    return searchableItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.route.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [searchQuery, searchableItems]);

  function clearCloseTimer() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function handleOpenDropdown(id) {
    clearCloseTimer();
    setOpenDropdownId(id);
  }

  function handleScheduleClose() {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => setOpenDropdownId(null), 150);
  }

  function handleNavigateItem(route) {
    setOpenDropdownId(null);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    if (route.startsWith('/#')) {
      const targetId = route.slice(2);
      if (normalizedPathname !== '/') {
        navigate('/');
        setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      } else {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    navigate(route);
  }

  return (
    <header className="sticky top-0 z-50 w-full shadow-xs">
      {/* Tier 1: EPFO Black Accessibility & Utility Topbar */}
      <div className="bg-[#000000] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-4 w-6 overflow-hidden rounded-[2px] border border-white/25">
              <span className="flex h-full w-full flex-col">
                <span className="h-1/3 bg-[#FF9933]" />
                <span className="h-1/3 bg-white" />
                <span className="h-1/3 bg-[#138808]" />
              </span>
            </span>
            <span className="font-medium tracking-wide text-white/95">
              Shiwansh Solution &nbsp;|&nbsp; UPVC Enterprise &amp; RBAC Portal
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] sm:gap-4">
            <a
              href="#main-content"
              className="epfo-keep-color text-white/90 transition hover:text-amber-300"
            >
              Skip to content
            </a>

            <span className="h-3.5 w-px bg-white/25" aria-hidden="true" />

            <div className="flex items-center gap-1" aria-label="Font size controls">
              <button
                type="button"
                onClick={() => setFontSizePx((prev) => Math.min(18, prev + 1))}
                title="Increase font size"
                className="rounded px-1.5 py-0.5 font-semibold text-white hover:bg-white/15"
              >
                A<sup>+</sup>
              </button>
              <button
                type="button"
                onClick={() => setFontSizePx(16)}
                title="Reset font size"
                className="rounded px-1.5 py-0.5 font-semibold text-white hover:bg-white/15"
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontSizePx((prev) => Math.max(14, prev - 1))}
                title="Decrease font size"
                className="rounded px-1.5 py-0.5 font-semibold text-white hover:bg-white/15"
              >
                A<sup>-</sup>
              </button>
            </div>

            <span className="h-3.5 w-px bg-white/25" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setHighContrast((prev) => !prev)}
              aria-pressed={highContrast}
              className={`rounded px-2 py-0.5 font-medium transition ${
                highContrast
                  ? 'bg-amber-400 text-black'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {highContrast ? 'Standard View' : 'High Contrast'}
            </button>
          </div>
        </div>
      </div>

      {/* Tier 2: EPFO White Branding Bar with Login Action Buttons & Search */}
      <div className="epfo-surface border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {showSidebarToggle && (
              <>
                <button
                  type="button"
                  onClick={onOpenMobileSidebar}
                  aria-label="Open workspace menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-[#312E81] transition hover:bg-[#EEF0FA] lg:hidden"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={onToggleSidebarCollapse}
                  aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-[#312E81] transition hover:bg-[#EEF0FA] lg:inline-flex"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M9 3v18" />
                  </svg>
                </button>
              </>
            )}

            <Link to="/" className="flex min-w-0 items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-[#312E81]/20 bg-[#EEF0FA] text-[#312E81] shadow-xs">
                <MenuIcon name="factory" className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-bold tracking-tight text-[#312E81] sm:text-lg">
                  Shiwansh UPVC Solution
                </div>
                <div className="epfo-muted truncate text-[11px] font-medium text-slate-600 sm:text-xs">
                  UPVC Manufacturing, Operations &amp; Role-Based Access Portal
                </div>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="Search modules and pages"
              aria-label="Search modules and pages"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-[#312E81] transition hover:bg-[#EEF0FA]"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </button>

            {!isAuthenticated ? (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  to="/login?role=employee"
                  className="epfo-keep-color inline-flex items-center gap-1.5 rounded-lg bg-[#312E81] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#252269]"
                >
                  <MenuIcon name="students" className="h-4 w-4" />
                  <span>Employee Login</span>
                </Link>
                <Link
                  to="/login?role=admin"
                  className="epfo-keep-color inline-flex items-center gap-1.5 rounded-lg border border-[#312E81] bg-white px-3.5 py-2 text-xs font-semibold text-[#312E81] transition hover:bg-[#EEF0FA]"
                >
                  <MenuIcon name="shield" className="h-4 w-4" />
                  <span>Admin / RBAC Login</span>
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <div className="hidden text-right md:block">
                  <div className="text-xs font-semibold text-slate-900">
                    {user?.name}
                  </div>
                  <div className="flex items-center justify-end gap-1">
                    {roles.slice(0, 2).map((role) => (
                      <span
                        key={role.roleId}
                        className="rounded-full bg-[#EEF0FA] px-2 py-0.5 text-[10px] font-semibold text-[#312E81]"
                      >
                        {role.name}
                      </span>
                    ))}
                    {roles.length > 2 && (
                      <span className="text-[10px] font-semibold text-slate-500">
                        +{roles.length - 2}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => refreshAuthorization({ silent: true })}
                  title="Sync latest RBAC permissions"
                  className="hidden items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
                >
                  <span className={rbacRefreshing ? 'animate-spin' : ''}>↻</span>
                  <span className="hidden xl:inline">Sync</span>
                </button>

                <Link
                  to="/dashboard"
                  className="epfo-keep-color hidden rounded-lg bg-[#312E81] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#252269] sm:inline-flex"
                >
                  Workspace
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  Logout
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle primary navigation"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-[#312E81] md:hidden"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d={mobileMenuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Tier 3: EPFO Deep Indigo Primary Navigation Bar (#312E81) */}
      <nav
        ref={navRef}
        aria-label="Primary portal navigation"
        className="bg-[#312E81] text-white"
      >
        <div className="mx-auto hidden max-w-7xl items-center gap-1 px-4 sm:px-6 md:flex lg:px-8">
          <Link
            to={isAuthenticated ? '/dashboard' : '/'}
            title="Home"
            aria-label="Home"
            className={`epfo-keep-color inline-flex items-center justify-center px-3 py-3 text-sm transition hover:bg-white/10 ${
              normalizedPathname === '/' || normalizedPathname === '/dashboard'
                ? 'bg-white/15 text-amber-300'
                : 'text-white'
            }`}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
            </svg>
          </Link>

          <div className="flex flex-wrap items-center">
            {navItems.map((item) => {
              const hasChildren = item.children && item.children.length > 0;
              const isOpen = openDropdownId === item.id;
              const itemRoute = normalizeRoutePath(item.route);
              const isActive =
                normalizedPathname === itemRoute ||
                item.children?.some(
                  (c) => normalizeRoutePath(c.route) === normalizedPathname
                );

              if (!hasChildren) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigateItem(item.route)}
                    className={`px-3.5 py-3 text-xs font-medium tracking-wide transition lg:text-[13px] ${
                      isActive
                        ? 'bg-white/15 font-semibold text-amber-300'
                        : 'text-white/95 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              }

              return (
                <div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => handleOpenDropdown(item.id)}
                  onMouseLeave={handleScheduleClose}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      clearCloseTimer();
                      setOpenDropdownId((prev) =>
                        prev === item.id ? null : item.id
                      );
                    }}
                    className={`inline-flex items-center gap-1 px-3.5 py-3 text-xs font-medium tracking-wide transition lg:text-[13px] ${
                      isActive || isOpen
                        ? 'bg-white/15 font-semibold text-amber-300'
                        : 'text-white/95 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    <svg
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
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

                  {isOpen && (
                    <div className="absolute left-0 top-full z-50 w-64 pt-0.5">
                      <div className="rounded-b-xl border border-slate-200 bg-white py-1.5 text-slate-800 shadow-xl ring-1 ring-black/5">
                        {item.children.map((child) => {
                          const childActive =
                            normalizeRoutePath(child.route) === normalizedPathname;
                          return (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => handleNavigateItem(child.route)}
                              className={`flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium transition ${
                                childActive
                                  ? 'bg-[#EEF0FA] font-semibold text-[#312E81]'
                                  : 'text-slate-700 hover:bg-[#F4F6FC] hover:text-[#312E81]'
                              }`}
                            >
                              <span className="truncate">{child.label}</span>
                              <span className="text-[10px] text-slate-400">&rsaquo;</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-white/15 bg-[#26236a] px-4 py-3 md:hidden">
            <div className="space-y-1">
              {navItems.map((item) => (
                <div key={item.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleNavigateItem(item.route)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold text-white hover:bg-white/10"
                  >
                    <span>{item.label}</span>
                  </button>
                  {item.children?.length > 0 && (
                    <div className="ml-3 space-y-1 border-l border-white/25 pl-3">
                      {item.children.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => handleNavigateItem(child.route)}
                          className="block w-full rounded px-2 py-1 text-left text-xs text-indigo-100 hover:bg-white/10"
                        >
                          {child.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {!isAuthenticated && (
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/15 pt-3">
                <Link
                  to="/login?role=employee"
                  className="epfo-keep-color rounded-lg bg-white px-3 py-2 text-center text-xs font-semibold text-[#312E81]"
                >
                  Employee Login
                </Link>
                <Link
                  to="/login?role=admin"
                  className="epfo-keep-color rounded-lg border border-white/40 px-3 py-2 text-center text-xs font-semibold text-white"
                >
                  Admin / RBAC
                </Link>
              </div>
            )}
          </div>
        )}
      </nav>

      <HeaderSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        isAuthenticated={isAuthenticated}
        results={filteredSearchResults}
        onSelectResult={handleNavigateItem}
      />
    </header>
  );
}
