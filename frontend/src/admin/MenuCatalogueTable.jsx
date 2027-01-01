import MenuIcon from '../components/MenuIcon.jsx';
import { getEffectiveMenuSortOrder } from '../utils/menuTree.js';

export default function MenuCatalogueTable({
  loading,
  menus,
  filteredRows,
  searchTerm,
  onSearchChange,
  onRefresh,
  canViewMatrix,
  activeRoles,
  navPreviewRoleId,
  onNavPreviewChange,
  roleVisibilityByMenuId,
  busyId,
  canCreate,
  canEdit,
  canDelete,
  isSuperAdmin,
  protectedDeleteMenuKeys,
  onAddSubmenu,
  onEdit,
  onToggleActive,
  onDelete,
}) {
  return (
    <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F4F6FC] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <MenuIcon name="settings" className="h-4 w-4 text-[#312E81]" />
          <h2 className="text-sm font-bold text-slate-900">
            Header Menus &amp; Submenus ({filteredRows.length} items)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search menu name, key, route..."
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#312E81]"
          />
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            Refresh
          </button>
        </div>
      </div>

      {canViewMatrix && activeRoles.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-5 py-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Nav Header View:
          </span>
          <button
            type="button"
            onClick={() => onNavPreviewChange('ALL')}
            className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
              navPreviewRoleId === 'ALL'
                ? 'epfo-keep-color border-[#312E81] bg-[#312E81] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-[#312E81]'
            }`}
          >
            All Catalogue
          </button>
          {activeRoles.map((role) => (
            <button
              key={role.roleId}
              type="button"
              onClick={() => onNavPreviewChange(role.roleId)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                navPreviewRoleId === role.roleId
                  ? 'epfo-keep-color border-[#312E81] bg-[#312E81] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-[#312E81]'
              }`}
            >
              {role.name} Nav
            </button>
          ))}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-4 py-3">Module / Submenu</th>
              <th className="px-4 py-3">Menu Key &amp; Route</th>
              {canViewMatrix && <th className="px-4 py-3">Visible On</th>}
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading && menus.length === 0 ? (
              <tr>
                <td
                  colSpan={canViewMatrix ? 6 : 5}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  Loading RBAC menu catalogue...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={canViewMatrix ? 6 : 5}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  No menus matched your filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((item) => {
                const isActive = item.isActive !== false;
                const isBusy = busyId === item.menuId;
                const visibleRoles = roleVisibilityByMenuId[item.menuId] || [];

                return (
                  <tr
                    key={item.menuId}
                    className={
                      item.depth > 0
                        ? 'bg-[#F4F6FC]/40 hover:bg-[#F4F6FC]'
                        : 'hover:bg-[#F4F6FC]/70'
                    }
                  >
                    <td className="px-4 py-3">
                      <div
                        className="flex items-center gap-2.5"
                        style={{ paddingLeft: `${item.depth * 20}px` }}
                      >
                        {item.depth > 0 && (
                          <span className="text-slate-400">└</span>
                        )}
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#EEF0FA] text-[#312E81]">
                          <MenuIcon name={item.icon} className="h-3.5 w-3.5" />
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {item.name}
                          </div>
                          {item.parentName && (
                            <div className="text-[10px] text-slate-500">
                              Under {item.parentName}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-[11px] font-semibold text-[#312E81]">
                        {item.menuKey}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {item.route}
                      </div>
                    </td>
                    {canViewMatrix && (
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {visibleRoles.length === 0 ? (
                            <span className="text-[10px] text-slate-400">
                              Hidden
                            </span>
                          ) : (
                            visibleRoles.map((r) => (
                              <span
                                key={r.roleId}
                                className="rounded-full bg-[#EEF0FA] px-2 py-0.5 text-[10px] font-semibold text-[#312E81]"
                              >
                                {r.name} #
                                {getEffectiveMenuSortOrder(item, r.roleId)}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                    )}
                    <td className="px-4 py-3 font-mono font-semibold text-[#312E81]">
                      #
                      {navPreviewRoleId === 'ALL'
                        ? item.sortOrder
                        : (item.effectiveOrder ??
                          getEffectiveMenuSortOrder(item, navPreviewRoleId))}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {canCreate && item.depth < 2 && (
                          <button
                            type="button"
                            onClick={() => onAddSubmenu(item)}
                            className="rounded-lg border border-indigo-200 bg-[#EEF0FA] px-2.5 py-1 font-semibold text-[#312E81] hover:bg-[#312E81] hover:text-white"
                          >
                            + Submenu
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                        )}
                        {isSuperAdmin && canEdit && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onToggleActive(item)}
                            className={`rounded-lg border px-2.5 py-1 font-semibold transition disabled:opacity-50 ${
                              isActive
                                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            }`}
                          >
                            {isBusy
                              ? '...'
                              : isActive
                                ? 'Deactivate'
                                : 'Activate'}
                          </button>
                        )}
                        {isSuperAdmin && canDelete && (
                          <button
                            type="button"
                            disabled={
                              isBusy ||
                              protectedDeleteMenuKeys.has(item.menuKey)
                            }
                            title={
                              protectedDeleteMenuKeys.has(item.menuKey)
                                ? 'Core system menu cannot be deleted'
                                : `Delete ${item.name}`
                            }
                            onClick={() => onDelete(item)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {isBusy ? '...' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
