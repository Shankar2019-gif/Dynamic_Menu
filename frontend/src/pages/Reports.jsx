import { useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { flattenMenuTree } from '../utils/menuTree.js';

export default function Reports() {
  const { activeMenus, loading } = useOutletContext();
  const rows = useMemo(() => flattenMenuTree(activeMenus), [activeMenus]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 text-slate-900 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Completion Rate
          </div>
          <div className="mt-1.5 text-3xl font-bold text-slate-900">92%</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 text-slate-900 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Sections
          </div>
          <div className="mt-1.5 text-3xl font-bold text-slate-900">
            {loading ? '...' : activeMenus.length}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 text-slate-900 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            System Status
          </div>
          <div className="mt-2 text-xl font-bold text-emerald-700">
            Operational
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-6 text-slate-900 shadow-sm">
        <h2 className="mb-4 text-xl font-bold text-slate-900">
          Available Sections
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Section</th>
                <th className="px-4 py-3">Parent</th>
                <th className="px-4 py-3">Path</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((item) => (
                <tr key={item.menuId} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 text-slate-700">{item.order}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <span style={{ paddingLeft: `${item.depth * 1.1}rem` }}>
                      {item.depth > 0 ? '\u21b3 ' : ''}
                      {item.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {item.parentLabel || 'Main Menu'}
                  </td>
                  <td className="px-4 py-3">
                    <code>{item.path}</code>
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan="4" className="px-4 py-6 text-center text-slate-500">
                    No sections available right now.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
