import { useMemo, useState } from 'react';
import { filterFlattenedMenus } from '../utils/menuTree.js';

export default function UserOverridesModal({
  targetUser,
  loading,
  saving,
  menus,
  permissionActions,
  overrideSet,
  onToggleCell,
  onSave,
  onClose,
}) {
  const [search, setSearch] = useState('');

  const hierarchicalMenus = useMemo(
    () => filterFlattenedMenus(menus, search),
    [menus, search]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="epfo-surface flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#312E81] px-6 py-4 text-white">
          <div>
            <h3 className="text-base font-bold">
              Explicit DENY Overrides &middot; {targetUser.name}
            </h3>
            <p className="text-xs text-indigo-100">
              Checked cells explicitly DENY that action for {targetUser.email}, even if granted by an assigned role.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
          >
            Close
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F4F6FC] px-6 py-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter menus..."
            className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#312E81]"
          />
          <span className="text-xs font-semibold text-rose-700">
            Active DENY Rules: {overrideSet.size}
          </span>
        </div>

        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading user permission overrides...
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="px-4 py-3">Menu / Submenu</th>
                  {permissionActions.map((act) => (
                    <th key={act.permissionCode} className="px-2 py-3 text-center">
                      {act.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {hierarchicalMenus.map((menu) => (
                  <tr key={menu.menuId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <div
                        className={`font-medium ${
                          menu.depth === 0
                            ? 'font-semibold text-slate-900'
                            : 'pl-5 text-slate-700'
                        }`}
                      >
                        {menu.depth > 0 && '└ '}
                        {menu.name}
                      </div>
                      <div
                        className={`font-mono text-[10px] text-slate-400 ${
                          menu.depth > 0 ? 'pl-5' : ''
                        }`}
                      >
                        {menu.menuKey}
                      </div>
                    </td>
                    {permissionActions.map((act) => {
                      const key = `${menu.menuId}#${act.permissionCode}`;
                      return (
                        <td
                          key={act.permissionCode}
                          className="px-2 py-2.5 text-center"
                        >
                          <input
                            type="checkbox"
                            checked={overrideSet.has(key)}
                            onChange={() =>
                              onToggleCell(menu.menuId, act.permissionCode)
                            }
                            title={`DENY ${menu.menuKey}:${act.permissionCode}`}
                            className="h-4 w-4 cursor-pointer accent-rose-600"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={onSave}
            className="epfo-keep-color rounded-xl bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {saving ? 'Saving Overrides...' : 'Save DENY Overrides'}
          </button>
        </div>
      </div>
    </div>
  );
}
