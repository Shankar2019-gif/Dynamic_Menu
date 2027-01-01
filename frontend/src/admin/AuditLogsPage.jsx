import { useCallback, useEffect, useState } from 'react';
import { fetchAuditLogs } from '../api/rbacApi.js';
import AlertMessage from '../components/AlertMessage.jsx';
import MenuIcon from '../components/MenuIcon.jsx';
import PermissionGuard from '../components/PermissionGuard.jsx';

function AuditLogsContent() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [entityKey, setEntityKey] = useState('');
  const [actorUserId, setActorUserId] = useState('');
  const [limit, setLimit] = useState(50);

  const loadLogs = useCallback(async (filters = {}) => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchAuditLogs(filters);
      setLogs(items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs({ limit: 50 });
  }, [loadLogs]);

  function handleApplyFilter(e) {
    e.preventDefault();
    loadLogs({
      entityKey: entityKey.trim(),
      actorUserId: actorUserId.trim(),
      limit,
    });
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleApplyFilter}
        className="epfo-surface grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-4 sm:items-end"
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Entity Key Filter
          </label>
          <input
            type="text"
            value={entityKey}
            onChange={(e) => setEntityKey(e.target.value)}
            placeholder="e.g. ROLE#role-employee or USER#..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-[#312E81]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Actor User ID
          </label>
          <input
            type="text"
            value={actorUserId}
            onChange={(e) => setActorUserId(e.target.value)}
            placeholder="Filter by actor userId"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-[#312E81]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Max Entries
          </label>
          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#312E81]"
          >
            <option value={25}>25 entries</option>
            <option value={50}>50 entries</option>
            <option value={100}>100 entries</option>
            <option value={200}>200 entries</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="epfo-keep-color flex-1 rounded-xl bg-[#312E81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#252269]"
          >
            Apply Filters
          </button>
          <button
            type="button"
            onClick={() => {
              setEntityKey('');
              setActorUserId('');
              setLimit(50);
              loadLogs({ limit: 50 });
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            Reset
          </button>
        </div>
      </form>

      <AlertMessage type="error" message={error} />

      <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#F4F6FC] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <MenuIcon name="file-text" className="h-4 w-4 text-[#312E81]" />
            <h2 className="text-sm font-bold text-slate-900">
              Immutable RBAC Audit Trail ({logs.length})
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Entity Key</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No audit records found.
                  </td>
                </tr>
              ) : (
                logs.map((entry) => {
                  const ts = entry.timestamp || String(entry.createdAt || '').split('#')[0];
                  return (
                    <tr
                      key={`${entry.entityKey}-${entry.createdAt}`}
                      className="hover:bg-[#F4F6FC]/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-600">
                        {ts ? new Date(ts).toLocaleString() : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#EEF0FA] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#312E81]">
                          {entry.action}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {entry.actorEmail || entry.actorUserId || 'system'}
                        </div>
                        {entry.actorEmail && (
                          <div className="font-mono text-[10px] text-slate-400">
                            {entry.actorUserId}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                        {entry.entityKey}
                      </td>
                      <td className="max-w-md px-4 py-3 font-mono text-[10px] text-slate-600">
                        <div className="truncate" title={JSON.stringify(entry.details)}>
                          {JSON.stringify(entry.details || {})}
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
    </div>
  );
}

export default function AuditLogsPage() {
  return (
    <PermissionGuard menuKey="administration.audit-logs" permissionCode="view">
      <AuditLogsContent />
    </PermissionGuard>
  );
}
