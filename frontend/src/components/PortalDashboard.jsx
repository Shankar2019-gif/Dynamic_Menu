import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import MenuIcon from '../components/MenuIcon.jsx';
import PermissionGuard from '../components/PermissionGuard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ACTION_META_BY_CODE } from '../data/upvcModuleData.js';

const MODULE_ACCENTS = [
  'border-l-[#DD6B00]',
  'border-l-[#008484]',
  'border-l-[#3A00C0]',
  'border-l-[#2B8E00]',
  'border-l-[#0B55F5]',
  'border-l-[#8E0082]',
  'border-l-[#D99606]',
];

function PortalDashboardContent() {
  const { user, roles, menus, flatMenus, permissionsByMenuKey } = useAuth();
  const [filterTab, setFilterTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const topModules = useMemo(
    () => menus.filter((m) => m.menuKey !== 'dashboard'),
    [menus]
  );

  const filteredModules = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return topModules.filter((mod) => {
      const isAdminMod = mod.menuKey.startsWith('administration');
      if (filterTab === 'operations' && isAdminMod) return false;
      if (filterTab === 'admin' && !isAdminMod) return false;
      if (!q) return true;
      const childMatch = (mod.children || []).some(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.menuKey.toLowerCase().includes(q)
      );
      return (
        mod.name.toLowerCase().includes(q) ||
        mod.menuKey.toLowerCase().includes(q) ||
        childMatch
      );
    });
  }, [topModules, filterTab, searchTerm]);

  const totalGrantedActions = useMemo(
    () =>
      Object.values(permissionsByMenuKey).reduce(
        (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
        0
      ),
    [permissionsByMenuKey]
  );

  return (
    <div className="space-y-6">
      {/* EPFO-Styled Hero Greeting Card */}
      <section
        className="epfo-surface overflow-hidden rounded-2xl border border-indigo-200/70 p-6 shadow-xs sm:p-8"
        style={{
          background:
            'linear-gradient(125deg, #EEF0FA 0%, #FFFFFF 55%, #F6E9F7 100%)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#312E81] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
              <MenuIcon name="shield" className="h-3.5 w-3.5" />
              <span>Authenticated RBAC Session</span>
            </span>
            <h2 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
              Welcome, {user?.name}
            </h2>
            <p className="epfo-muted mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Your navigation bar, sidebar tree, and module actions are dynamically computed from your assigned roles and DynamoDB user overrides.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {roles.map((r) => (
                <span
                  key={r.roleId}
                  className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-[#312E81]"
                >
                  Role: {r.name}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-white/90 px-4 py-3 text-xs shadow-xs">
            <div className="text-slate-500">Account Email</div>
            <div className="font-semibold text-slate-900">{user?.email}</div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                {user?.status || 'ACTIVE'}
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                Policy v{user?.authorizationVersion || 1}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* EPFO #2F2F85 Stats Strip */}
      <section className="rounded-2xl bg-[#2F2F85] px-6 py-5 text-white shadow-sm">
        <div className="grid gap-4 text-center sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-white/25">
          <div>
            <div className="text-2xl font-bold">{topModules.length}</div>
            <div className="mt-0.5 text-xs text-indigo-100">
              Authorized Top Modules
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold">{flatMenus.length}</div>
            <div className="mt-0.5 text-xs text-indigo-100">
              Total Visible Menus &amp; Submenus
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold">{totalGrantedActions}</div>
            <div className="mt-0.5 text-xs text-indigo-100">
              Effective Action Grants
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold">{roles.length}</div>
            <div className="mt-0.5 text-xs text-indigo-100">
              Active Assigned Roles
            </div>
          </div>
        </div>
      </section>

      {/* EPFO Pill-Filtered Authorized Modules Directory */}
      <section className="epfo-surface rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Your Authorized <span className="text-[#312E81]">UPVC Modules</span>
            </h3>
            <p className="text-xs text-slate-500">
              Only modules permitted by your active roles (minus any DENY overrides) appear here.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {[
              { id: 'all', label: 'All Authorized' },
              { id: 'operations', label: 'UPVC Operations' },
              { id: 'admin', label: 'Administration' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  filterTab === tab.id
                    ? 'epfo-keep-color border-[#2F2F85] bg-[#2F2F85] text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-[#2F2F85]'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter modules..."
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs outline-none focus:border-[#312E81]"
            />
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredModules.length === 0 ? (
            <div className="col-span-full py-8 text-center text-xs text-slate-500">
              No authorized modules match your filter.
            </div>
          ) : (
            filteredModules.map((mod, idx) => {
              const accentClass = MODULE_ACCENTS[idx % MODULE_ACCENTS.length];
              const perms = permissionsByMenuKey[mod.menuKey] || [];
              return (
                <div
                  key={mod.menuId}
                  className={`flex flex-col justify-between rounded-xl border border-slate-200 border-l-4 bg-[#F4F6FC]/50 p-4 transition hover:bg-white hover:shadow-sm ${accentClass}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#EEF0FA] text-[#312E81]">
                          <MenuIcon name={mod.icon} className="h-4 w-4" />
                        </span>
                        <div>
                          <Link
                            to={mod.route}
                            className="text-sm font-bold text-slate-900 hover:text-[#312E81] hover:underline"
                          >
                            {mod.name}
                          </Link>
                          <div className="font-mono text-[10px] text-slate-500">
                            {mod.menuKey}
                          </div>
                        </div>
                      </div>
                      <Link
                        to={mod.route}
                        className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#312E81] hover:bg-[#312E81] hover:text-white"
                      >
                        Open
                      </Link>
                    </div>

                    {(mod.children || []).length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {mod.children.map((child) => (
                          <Link
                            key={child.menuId}
                            to={child.route}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-[#312E81] hover:text-[#312E81]"
                          >
                            {child.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {perms.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1 border-t border-slate-200/70 pt-2.5">
                      {perms.map((code) => (
                        <span
                          key={code}
                          className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#312E81]"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Effective Permissions Inspector */}
      <section className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-[#F4F6FC] px-5 py-3.5">
          <h3 className="text-sm font-bold text-slate-900">
            Effective Action Permissions Summary ({Object.keys(permissionsByMenuKey).length} endpoints/modules)
          </h3>
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
          {Object.entries(permissionsByMenuKey)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([menuKey, codes]) => (
              <div
                key={menuKey}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs"
              >
                <code className="font-mono text-[11px] font-semibold">
                  {menuKey}
                </code>
                <div className="flex flex-wrap gap-1">
                  {codes.map((c) => {
                    const meta = ACTION_META_BY_CODE[c];
                    return (
                      <span
                        key={c}
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          meta?.tone || 'border-slate-200 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {meta?.label || c}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}

export default function PortalDashboard() {
  return (
    <PermissionGuard menuKey="dashboard" permissionCode="view">
      <PortalDashboardContent />
    </PermissionGuard>
  );
}
