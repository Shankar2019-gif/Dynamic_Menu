import { NavLink } from 'react-router-dom';
import MenuIcon from './MenuIcon.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const ADMIN_NAV_ITEMS = [
  { label: 'Overview', path: '/admin', icon: 'dashboard', end: true },
  { label: 'Menu Management', path: '/admin/menus', icon: 'settings', end: false },
];

export default function AdminSidebar({ theme }) {
  const { adminUser: user, logoutAdmin: logout } = useAuth();

  return (
    <aside
      className={`flex w-full shrink-0 flex-col px-4 py-5 md:w-64 ${theme.sidebarClass}`}
    >
      <div
        className={`mb-4 flex items-center gap-3 border-b px-2 pb-4 ${theme.sidebarDividerClass}`}
      >
        <div
          className={`grid h-9 w-9 place-items-center rounded-lg text-sm font-extrabold ${theme.brandBadgeClass}`}
        >
          {theme.badgeLabel}
        </div>
        <div>
          <div className="text-sm font-bold text-stone-900">
            Shiwansh Solution
          </div>
          <div className={`text-xs font-medium ${theme.subtitleClass}`}>
            {theme.portalName}
          </div>
        </div>
      </div>

      <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
        Workspace
      </div>
      <nav aria-label="Admin portal navigation" className="flex flex-1 flex-col gap-1">
        {ADMIN_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                isActive ? theme.navActiveClass : theme.navInactiveClass
              }`
            }
          >
            <MenuIcon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className={`mt-4 space-y-2 border-t pt-4 ${theme.sidebarDividerClass}`}>
        {user && (
          <div className={`rounded-xl px-3 py-2.5 text-xs ${theme.profileCardClass}`}>
            <div className="font-semibold text-stone-900">{user.name}</div>
            <div className="mt-0.5 truncate text-stone-600">{user.email}</div>
            <span
              className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${theme.rolePillClass}`}
            >
              {user.role}
            </span>
          </div>
        )}

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${theme.navInactiveClass}`}
        >
          <MenuIcon name="external" />
          <span>View Website</span>
        </a>

        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center rounded-lg border border-stone-300 bg-white/80 px-3 py-2 text-xs font-semibold text-stone-800 transition hover:border-[#8e9760] hover:bg-[#A2AB73] hover:text-stone-950"
        >
          Logout
        </button>
      </div>
    </aside>
  );
}
