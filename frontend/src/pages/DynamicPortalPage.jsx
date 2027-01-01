import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import MenuIcon from '../components/MenuIcon.jsx';
import { AccessDeniedCard } from '../components/PermissionGuard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ACTION_META_BY_CODE, getDatasetForMenuKey } from '../data/upvcModuleData.js';
import { normalizeRoutePath } from '../utils/menuTree.js';

const TOOLBAR_ACTIONS = [
  { code: 'export', label: 'Export', toastLabel: 'Export CSV / Excel', style: 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100' },
  { code: 'print', label: 'Print', toastLabel: 'Print Document', style: 'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100' },
  { code: 'assign', label: 'Assign', toastLabel: 'Assign Team', style: 'border-cyan-200 bg-cyan-50 text-cyan-800 hover:bg-cyan-100' },
  { code: 'dispatch', label: 'Dispatch', toastLabel: 'Release Dispatch', style: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100' },
];

const ROW_ACTIONS = [
  { code: 'edit', label: 'Edit', nextStatus: 'Updated', style: 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100' },
  { code: 'approve', label: 'Approve', nextStatus: 'Approved', style: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' },
  { code: 'reject', label: 'Reject', nextStatus: 'Rejected', style: 'border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100' },
  { code: 'inspect', label: 'Inspect', nextStatus: 'QC Checked', style: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800 hover:bg-fuchsia-100' },
  { code: 'complete', label: 'Complete', nextStatus: 'Completed', style: 'border-lime-200 bg-lime-50 text-lime-800 hover:bg-lime-100' },
];

export default function DynamicPortalPage() {
  const { loading, can, getMenuPermissions, findMenuByRoute } = useAuth();
  const { pathname } = useLocation();
  const normalizedPathname = normalizeRoutePath(pathname);

  const matchedMenu = useMemo(
    () => findMenuByRoute(normalizedPathname),
    [findMenuByRoute, normalizedPathname]
  );

  const dataset = useMemo(
    () => getDatasetForMenuKey(matchedMenu?.menuKey || ''),
    [matchedMenu?.menuKey]
  );

  const [rows, setRows] = useState(dataset.rows);
  const [actionToast, setActionToast] = useState(null);

  useEffect(() => {
    setRows(dataset.rows);
    setActionToast(null);
  }, [dataset, normalizedPathname]);

  if (loading) {
    return (
      <div className="epfo-surface rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Verifying RBAC permissions for {normalizedPathname}...
      </div>
    );
  }

  if (!matchedMenu) {
    return (
      <AccessDeniedCard
        menuKey={normalizedPathname.replace(/^\//, '').replace(/\//g, '.') || 'unknown'}
        permissionCode="view"
        title="Module Not Authorized or Inactive"
        message={`You do not have "view" permission for route "${normalizedPathname}", or this menu is currently inactive in the RBAC catalogue.`}
      />
    );
  }

  const grantedPerms = getMenuPermissions(matchedMenu.menuKey);
  const hasDirectView =
    matchedMenu.hasDirectAccess !== false && grantedPerms.includes('view');
  const authorizedChildren = matchedMenu.children || [];

  if (!hasDirectView && authorizedChildren.length === 0) {
    return (
      <AccessDeniedCard menuKey={matchedMenu.menuKey} permissionCode="view" />
    );
  }

  function triggerAction(actionLabel, rowId = null, nextStatus = null) {
    setActionToast(
      rowId
        ? `Executed "${actionLabel}" on ${rowId} (${matchedMenu.menuKey})`
        : `Executed "${actionLabel}" on ${matchedMenu.name} (${matchedMenu.menuKey})`
    );
    if (rowId && nextStatus) {
      setRows((prev) =>
        prev.map((r) => (r.id === rowId ? { ...r, status: nextStatus } : r))
      );
    }
  }

  function handleAddQuickRecord() {
    const newId = `NEW-${Math.floor(100 + Math.random() * 900)}`;
    setRows((prev) => [
      {
        id: newId,
        col1: newId,
        col2: `New ${matchedMenu.name} Entry`,
        col3: matchedMenu.menuKey,
        status: 'Created',
      },
      ...prev,
    ]);
    setActionToast(`Created record ${newId} in ${matchedMenu.name}.`);
  }

  function handleDeleteRow(rowId) {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
    setActionToast(`Deleted record ${rowId} (${matchedMenu.menuKey}:delete).`);
  }

  const canDelete = can(matchedMenu.menuKey, 'delete');
  const permittedRowActions = ROW_ACTIONS.filter((a) =>
    can(matchedMenu.menuKey, a.code)
  );

  return (
    <div className="space-y-6">
      <div className="epfo-surface rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#EEF0FA] text-[#312E81]">
              <MenuIcon name={matchedMenu.icon} className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {matchedMenu.name}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
                {dataset.summary}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {can(matchedMenu.menuKey, 'create') && (
              <button
                type="button"
                onClick={handleAddQuickRecord}
                className="epfo-keep-color inline-flex items-center gap-1.5 rounded-xl bg-[#312E81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#252269]"
              >
                <MenuIcon name="plus" className="h-3.5 w-3.5" />
                <span>Create Record</span>
              </button>
            )}
            {TOOLBAR_ACTIONS.filter((a) => can(matchedMenu.menuKey, a.code)).map(
              (action) => (
                <button
                  key={action.code}
                  type="button"
                  onClick={() => triggerAction(action.toastLabel)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${action.style}`}
                >
                  {action.label}
                </button>
              )
            )}
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-[#F4F6FC] p-3.5">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Granted Actions for <code>{matchedMenu.menuKey}</code>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {grantedPerms.length === 0 ? (
              <span className="text-xs text-slate-500">
                Parent container only (access via authorized submenus below)
              </span>
            ) : (
              grantedPerms.map((code) => {
                const meta = ACTION_META_BY_CODE[code];
                return (
                  <span
                    key={code}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      meta?.tone || 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    ✓ {meta?.label || code}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </div>

      {actionToast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {actionToast}
        </div>
      )}

      {authorizedChildren.length > 0 && (
        <div className="epfo-surface rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Authorized Submodules under {matchedMenu.name}
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {authorizedChildren.map((child) => (
              <Link
                key={child.menuId}
                to={child.route}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F4F6FC]/60 p-4 transition hover:border-[#312E81] hover:bg-[#EEF0FA]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#312E81] text-white">
                    <MenuIcon name={child.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900">
                      {child.name}
                    </div>
                    <div className="truncate font-mono text-[10px] text-slate-500">
                      {child.route}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#312E81]">&rsaquo;</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {hasDirectView && matchedMenu.menuKey !== 'administration' && (
        <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-[#F4F6FC] px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">
              {matchedMenu.name} Workspace Records ({rows.length})
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  {dataset.columns.map((col) => (
                    <th key={col} className="px-4 py-3">
                      {col}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Permitted Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F4F6FC]/60">
                    <td className="px-4 py-3 font-mono font-semibold text-[#312E81]">
                      {row.col1}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {row.col2}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.col3}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#EEF0FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#312E81]">
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {permittedRowActions.map((action) => (
                          <button
                            key={action.code}
                            type="button"
                            onClick={() =>
                              triggerAction(action.label, row.id, action.nextStatus)
                            }
                            className={`rounded-lg border px-2.5 py-1 font-semibold ${action.style}`}
                          >
                            {action.label}
                          </button>
                        ))}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row.id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            Delete
                          </button>
                        )}
                        {permittedRowActions.length === 0 && !canDelete && (
                          <span className="text-[11px] text-slate-400">
                            Read-Only
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
