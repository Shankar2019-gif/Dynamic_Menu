import { useState } from 'react';
import { createPermissionAction } from '../api/rbacApi.js';

export default function PermissionActionsTab({
  actions,
  canCreateAction,
  onCreated,
  onFeedback,
}) {
  const [actionCode, setActionCode] = useState('');
  const [actionName, setActionName] = useState('');
  const [actionDesc, setActionDesc] = useState('');
  const [actionOrder, setActionOrder] = useState(130);
  const [creating, setCreating] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setCreating(true);
    onFeedback(null);
    try {
      const res = await createPermissionAction({
        permissionCode: actionCode,
        name: actionName,
        description: actionDesc,
        sortOrder: Number(actionOrder),
      });
      onFeedback({
        type: 'success',
        text: res.message || `Added permission action "${actionCode}".`,
      });
      setActionCode('');
      setActionName('');
      setActionDesc('');
      setActionOrder(130);
      await onCreated();
    } catch (err) {
      onFeedback({ type: 'error', text: err.message });
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {canCreateAction && (
        <div className="lg:col-span-4">
          <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="bg-[#312E81] px-5 py-4 text-white">
              <h3 className="text-base font-bold">Add Custom Permission Action</h3>
              <p className="mt-0.5 text-xs text-indigo-100">
                Extend the matrix with domain-specific action codes.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Permission Code
                </label>
                <input
                  type="text"
                  required
                  value={actionCode}
                  onChange={(e) => setActionCode(e.target.value)}
                  placeholder="e.g. calibrate"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs outline-none focus:border-[#312E81]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={actionName}
                  onChange={(e) => setActionName(e.target.value)}
                  placeholder="e.g. Calibrate"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#312E81]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <input
                  type="text"
                  value={actionDesc}
                  onChange={(e) => setActionDesc(e.target.value)}
                  placeholder="Calibrate UPVC welding/cutting machines"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs outline-none focus:border-[#312E81]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Sort Order
                </label>
                <input
                  type="number"
                  value={actionOrder}
                  onChange={(e) => setActionOrder(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs outline-none focus:border-[#312E81]"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="epfo-keep-color w-full rounded-xl bg-[#312E81] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#252269] disabled:opacity-60"
              >
                {creating ? 'Creating...' : 'Create Permission Action'}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className={canCreateAction ? 'lg:col-span-8' : 'lg:col-span-12'}>
        <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-[#F4F6FC] px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">
              Permission Actions Catalogue ({actions.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-200">
            {actions.map((act) => (
              <div
                key={act.permissionCode}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {act.name}
                    </span>
                    <code className="text-[11px]">{act.permissionCode}</code>
                    {act.isSystem && (
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-[#312E81]">
                        System
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {act.description || 'Custom permission action'}
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-400">
                  Order {act.sortOrder}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
