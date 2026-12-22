import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import MenuIcon from './MenuIcon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { buildMenuTree } from '../utils/menuTree.js';

export default function UserHeader({ menus, loading }) {
  const { user, authLoading, openLogin, openRegister, logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState(null);

  const navItems = useMemo(() => {
    if (!loading && menus.length === 0) {
      return [
        {
          menuId: 'default-home',
          label: 'Home',
          path: '/',
          icon: 'dashboard',
          parentId: null,
        },
      ];
    }
    return menus;
  }, [menus, loading]);

  const menuTree = useMemo(() => buildMenuTree(navItems), [navItems]);

  useEffect(() => {
    setOpenDropdownId(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!openDropdownId) return undefined;
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setOpenDropdownId(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openDropdownId]);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-300/80 bg-[#F9F0E0] text-stone-900 shadow-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Left: Brand + Dynamic Navigation (with Nested Submenu Dropdowns) */}
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-3 text-stone-900 transition hover:opacity-85"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-stone-900 text-sm font-extrabold tracking-tight text-[#FFF7EB] shadow-sm">
              SS
            </span>
            <div className="leading-tight">
              <div className="text-base font-bold tracking-tight text-stone-900 sm:text-lg">
                Shiwansh Solution
              </div>
              <div className="text-[11px] font-medium text-stone-600">
                Technology &amp; Cloud
              </div>
            </div>
          </Link>

          <nav
            aria-label="Header navigation"
            className="hidden items-center gap-1.5 md:flex"
          >
            {loading && menuTree.length === 0 ? (
              <span className="px-3 py-1.5 text-sm text-stone-500">
                Loading...
              </span>
            ) : (
              menuTree.map((item) => {
                const hasChildren = item.children.length > 0;
                const isDropdownOpen = openDropdownId === item.menuId;
                const isOwnActive =
                  item.path === '/'
                    ? pathname === '/'
                    : pathname === item.path;
                const isChildActive = item.children.some(
                  (child) => child.path === pathname
                );

                if (!hasChildren) {
                  return (
                    <NavLink
                      key={item.menuId}
                      to={item.path}
                      end={item.path === '/'}
                      className={({ isActive }) =>
                        `inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                          isActive
                            ? 'bg-stone-900 text-[#FFF7EB] shadow-xs'
                            : 'text-stone-800 hover:bg-[#A2AB73] hover:text-stone-950'
                        }`
                      }
                    >
                      <MenuIcon name={item.icon} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                }

                const isHighlighted = isOwnActive || isChildActive;

                return (
                  <div
                    key={item.menuId}
                    className="relative"
                    onMouseEnter={() => setOpenDropdownId(item.menuId)}
                    onMouseLeave={() => setOpenDropdownId(null)}
                  >
                    <div
                      className={`inline-flex items-center rounded-lg text-sm font-medium transition ${
                        isHighlighted
                          ? 'bg-stone-900 text-[#FFF7EB] shadow-xs'
                          : 'text-stone-800 hover:bg-[#A2AB73] hover:text-stone-950'
                      }`}
                    >
                      <NavLink
                        to={item.path}
                        end={item.path === '/'}
                        onClick={() => setOpenDropdownId(null)}
                        className="inline-flex items-center gap-2 py-2 pl-3.5 pr-1.5"
                      >
                        <MenuIcon name={item.icon} />
                        <span>{item.label}</span>
                      </NavLink>
                      <button
                        type="button"
                        aria-label={`Toggle ${item.label} submenu`}
                        aria-expanded={isDropdownOpen}
                        onClick={() =>
                          setOpenDropdownId((prev) =>
                            prev === item.menuId ? null : item.menuId
                          )
                        }
                        className="py-2 pl-0.5 pr-2.5"
                      >
                        <svg
                          className={`h-3.5 w-3.5 transition-transform ${
                            isDropdownOpen ? 'rotate-180' : ''
                          }`}
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            fillRule="evenodd"
                            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </button>
                    </div>

                    {isDropdownOpen && (
                      <div className="absolute left-0 top-full z-50 w-56 pt-1.5">
                        <div className="rounded-xl border border-stone-300/90 bg-[#F9F0E0] p-1.5 shadow-lg">
                          {item.children.map((child) => (
                            <NavLink
                              key={child.menuId}
                              to={child.path}
                              onClick={() => setOpenDropdownId(null)}
                              className={({ isActive }) =>
                                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                                  isActive
                                    ? 'bg-stone-900 text-[#FFF7EB]'
                                    : 'text-stone-800 hover:bg-[#A2AB73] hover:text-stone-950'
                                }`
                              }
                            >
                              <MenuIcon name={child.icon} />
                              <span>{child.label}</span>
                            </NavLink>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </nav>
        </div>

        {/* Right: Auth Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          {authLoading ? null : user ? (
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-stone-300 bg-white/70 px-4 py-2 text-sm font-semibold text-stone-800 transition hover:border-[#8e9760] hover:bg-[#A2AB73] hover:text-stone-950"
            >
              Logout
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openLogin()}
                className="rounded-lg border-2 border-[#A2AB73] bg-[#A2AB73]/25 px-4 py-2 text-sm font-semibold text-stone-900 shadow-xs transition hover:bg-[#A2AB73] hover:text-stone-950"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => openRegister()}
                className="rounded-lg border border-[#8e9760] bg-[#A2AB73] px-4 py-2 text-sm font-semibold text-stone-950 shadow-sm transition hover:bg-[#919a63] hover:text-stone-950"
              >
                Register
              </button>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center rounded-lg border border-stone-300 p-2 text-stone-800 transition hover:border-[#8e9760] hover:bg-[#A2AB73] hover:text-stone-950 md:hidden"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d={
                mobileOpen
                  ? 'M6 18L18 6M6 6l12 12'
                  : 'M4 6h16M4 12h16M4 18h16'
              }
            />
          </svg>
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-stone-300/80 bg-[#F9F0E0] px-4 py-4 md:hidden">
          <nav
            className="flex flex-col gap-1.5"
            aria-label="Mobile header navigation"
          >
            {menuTree.map((item) => (
              <div key={item.menuId} className="space-y-1">
                <NavLink
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `inline-flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-stone-900 text-[#FFF7EB]'
                        : 'text-stone-800 hover:bg-[#A2AB73] hover:text-stone-950'
                    }`
                  }
                >
                  <MenuIcon name={item.icon} />
                  <span>{item.label}</span>
                </NavLink>

                {item.children.length > 0 && (
                  <div className="ml-4 flex flex-col gap-1 border-l-2 border-[#A2AB73]/70 pl-3">
                    {item.children.map((child) => (
                      <NavLink
                        key={child.menuId}
                        to={child.path}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                            isActive
                              ? 'bg-stone-900 text-[#FFF7EB]'
                              : 'text-stone-700 hover:bg-[#A2AB73] hover:text-stone-950'
                          }`
                        }
                      >
                        <MenuIcon name={child.icon} />
                        <span>{child.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-stone-300/80 pt-4">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="rounded-lg border border-stone-300 bg-white/75 px-3.5 py-2 text-sm font-semibold text-stone-800 transition hover:bg-[#A2AB73] hover:text-stone-950"
              >
                Logout
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openLogin();
                  }}
                  className="rounded-lg border-2 border-[#A2AB73] bg-[#A2AB73]/25 py-2 text-sm font-semibold text-stone-900 transition hover:bg-[#A2AB73]"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openRegister();
                  }}
                  className="rounded-lg border border-[#8e9760] bg-[#A2AB73] py-2 text-sm font-semibold text-stone-950 transition hover:bg-[#919a63]"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
