import { ICON_OPTIONS } from '../components/MenuIcon.jsx';
import { ROOT_PARENT_ID } from '../utils/menuTree.js';

export default function MenuFormPanel({
  editingId,
  selectedParent,
  isSuperAdmin,
  canEditMatrix,
  activeRoles,
  menus,
  roleMatrices,
  parentOptions,
  formState,
  setFormState,
  selectedRoleIds,
  roleSortOrders,
  submitting,
  nameInputRef,
  superAdminRoleId,
  protectedSuperAdminMenuKeys,
  getNextSortOrder,
  onParentChange,
  onNameChange,
  onGlobalOrderChange,
  onToggleRoleSelection,
  onRoleOrderChange,
  onSubmit,
  onReset,
}) {
  return (
    <div className="epfo-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="bg-[#312E81] px-5 py-4 text-white">
        <h2 className="text-base font-bold">
          {editingId
            ? 'Edit Menu / Submenu'
            : selectedParent
              ? `Add Submenu under "${selectedParent.name}"`
              : 'Add Header Menu / Submenu'}
        </h2>
        <p className="mt-0.5 text-xs text-indigo-100">
          {isSuperAdmin
            ? 'Updates RbacMenus and immediately syncs authorized navigation bars.'
            : 'Add and edit header menu items and submenus for your portal.'}
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 p-5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Parent Module (Leave ROOT for Header Menu)
          </label>
          <select
            value={formState.parentId}
            onChange={(e) => onParentChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-[#312E81]"
          >
            <option value={ROOT_PARENT_ID}>ROOT (Top-Level Header Menu)</option>
            {parentOptions.map((opt) => (
              <option key={opt.menuId} value={opt.menuId}>
                {opt.depth > 0 ? `└ ${opt.name}` : opt.name} ({opt.menuKey})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Display Name
          </label>
          <input
            ref={nameInputRef}
            type="text"
            required
            value={formState.name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="e.g. Warranty Claims"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#312E81]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Menu Key (Unique Identifier)
          </label>
          <input
            type="text"
            required
            value={formState.menuKey}
            onChange={(e) =>
              setFormState((prev) => ({ ...prev, menuKey: e.target.value }))
            }
            placeholder="e.g. quality.warranty-claims"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs outline-none focus:border-[#312E81]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Route Path
          </label>
          <input
            type="text"
            required
            value={formState.route}
            onChange={(e) =>
              setFormState((prev) => ({ ...prev, route: e.target.value }))
            }
            placeholder="e.g. /quality/warranty-claims"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs outline-none focus:border-[#312E81]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Icon
            </label>
            <select
              value={formState.icon}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, icon: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#312E81]"
            >
              {ICON_OPTIONS.map((ic) => (
                <option key={ic} value={ic}>
                  {ic}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nav Header Place (Order)
            </label>
            <input
              type="number"
              min={1}
              required
              value={formState.sortOrder}
              onChange={(e) => onGlobalOrderChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-[#312E81]"
            />
            <p className="mt-1 text-[10px] text-slate-500">
              1-based nav position (Next:{' '}
              {getNextSortOrder(menus, formState.parentId)}).
            </p>
          </div>
        </div>

        {canEditMatrix && activeRoles.length > 0 && (
          <div className="rounded-xl border border-indigo-100 bg-[#F4F6FC] p-3.5">
            <div className="mb-1 text-xs font-bold text-[#312E81]">
              Visible on Role Sides &amp; Nav Place #
            </div>
            <p className="mb-2.5 text-[10px] text-slate-500">
              Pick roles and set the exact position (1, 2, 3...) in each role&apos;s navigation header.
            </p>
            <div className="space-y-2">
              {activeRoles.map((role) => {
                const checked = selectedRoleIds.includes(role.roleId);
                const isProtectedCore =
                  editingId &&
                  role.roleId === superAdminRoleId &&
                  protectedSuperAdminMenuKeys.has(formState.menuKey);
                const nextRoleOrder = getNextSortOrder(
                  menus,
                  formState.parentId,
                  role.roleId,
                  roleMatrices
                );

                return (
                  <div
                    key={role.roleId}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                      isProtectedCore
                        ? 'border-[#312E81]/30 bg-white text-slate-500'
                        : checked
                          ? 'border-[#312E81] bg-[#EEF0FA] text-[#312E81]'
                          : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <label
                      title={
                        isProtectedCore
                          ? 'Super Admin retains core administration access to prevent lockout'
                          : `Show in ${role.name} sidebar & topbar`
                      }
                      className={`flex flex-1 items-center gap-2 font-semibold ${
                        isProtectedCore ? 'cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={Boolean(isProtectedCore)}
                        checked={checked}
                        onChange={() => onToggleRoleSelection(role.roleId)}
                        className="accent-[#312E81]"
                      />
                      <span>{role.name}</span>
                    </label>

                    {checked && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-medium text-slate-500">
                          Place #
                        </span>
                        <input
                          type="number"
                          min={1}
                          required
                          value={roleSortOrders[role.roleId] ?? nextRoleOrder}
                          onChange={(e) =>
                            onRoleOrderChange(role.roleId, e.target.value)
                          }
                          className="w-16 rounded-md border border-indigo-200 bg-white px-2 py-1 text-center font-mono text-xs font-semibold text-[#312E81] outline-none focus:border-[#312E81]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {isSuperAdmin && (
          <div className="space-y-2 pt-1 text-xs">
            <label className="flex items-center gap-2 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={formState.isActive}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, isActive: e.target.checked }))
                }
                className="accent-[#312E81]"
              />
              <span>Active in Menu Catalogue</span>
            </label>

            {!editingId && selectedRoleIds.includes(superAdminRoleId) && (
              <label className="flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={formState.autoGrantSuperAdmin}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      autoGrantSuperAdmin: e.target.checked,
                    }))
                  }
                  className="accent-[#312E81]"
                />
                <span>
                  Auto-grant all actions (View/Create/Edit/Delete) to Super Admin
                </span>
              </label>
            )}
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="epfo-keep-color flex-1 rounded-xl bg-[#312E81] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#252269] disabled:opacity-60"
          >
            {submitting
              ? 'Saving...'
              : editingId
                ? 'Save Changes'
                : selectedParent
                  ? 'Add Submenu'
                  : 'Add Header Menu'}
          </button>
          {(editingId || formState.parentId !== ROOT_PARENT_ID) && (
            <button
              type="button"
              onClick={onReset}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700"
            >
              Reset
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
