import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { createMenu, deleteMenu, updateMenu } from '../api/menuApi.js';
import { ICON_OPTIONS } from '../components/MenuIcon.jsx';
import { flattenMenuTree } from '../utils/menuTree.js';

const STARTER_MENUS = [
  {
    label: 'Home',
    path: '/',
    icon: 'dashboard',
    order: 1,
    isActive: true,
    parentId: null,
  },
];

function getNextOrderForParent(menus, parentId) {
  const targetParent = parentId || '';
  const siblings = menus.filter((m) => (m.parentId || '') === targetParent);
  if (!siblings.length) return 1;
  return Math.max(...siblings.map((m) => Number(m.order) || 0)) + 1;
}

export default function MenuManagement() {
  const { menus, loading, refreshing, refreshMenus, theme } =
    useOutletContext();

  const [editingId, setEditingId] = useState(null);
  const [formState, setFormState] = useState({
    label: '',
    path: '',
    icon: 'circle',
    order: 1,
    isActive: true,
    parentId: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const labelInputRef = useRef(null);

  const hierarchicalRows = useMemo(() => flattenMenuTree(menus), [menus]);

  // Top-level menus available to act as parent menus in the header.
  const parentOptions = useMemo(
    () =>
      hierarchicalRows.filter(
        (item) => !item.parentId && item.menuId !== editingId
      ),
    [hierarchicalRows, editingId]
  );

  const editingRow = useMemo(
    () => hierarchicalRows.find((item) => item.menuId === editingId) || null,
    [hierarchicalRows, editingId]
  );

  const selectedParent = useMemo(
    () =>
      menus.find((item) => item.menuId === formState.parentId) || null,
    [menus, formState.parentId]
  );

  useEffect(() => {
    if (!editingId) {
      setFormState((prev) => ({
        ...prev,
        order: getNextOrderForParent(menus, prev.parentId),
      }));
    }
  }, [menus, editingId, formState.parentId]);

  function resetForm() {
    setEditingId(null);
    setFormState({
      label: '',
      path: '',
      icon: 'circle',
      order: getNextOrderForParent(menus, ''),
      isActive: true,
      parentId: '',
    });
  }

  function startEdit(item) {
    setFeedback(null);
    setEditingId(item.menuId);
    setFormState({
      label: item.label,
      path: item.path,
      icon: item.icon || 'circle',
      order: Number(item.order ?? 0),
      isActive: item.isActive !== false,
      parentId: item.parentId || '',
    });
    labelInputRef.current?.focus();
  }

  function startAddSubmenu(parentItem) {
    setFeedback(null);
    setEditingId(null);
    setFormState({
      label: '',
      path: '',
      icon: 'circle',
      order: getNextOrderForParent(menus, parentItem.menuId),
      isActive: true,
      parentId: parentItem.menuId,
    });
    labelInputRef.current?.focus();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const payload = {
        label: formState.label.trim(),
        path: formState.path.trim(),
        icon: formState.icon,
        order: Number(formState.order),
        isActive: Boolean(formState.isActive),
        parentId: formState.parentId ? formState.parentId : null,
      };

      if (editingId) {
        await updateMenu(editingId, payload);
        setFeedback({ type: 'info', text: `Updated "${payload.label}".` });
      } else {
        await createMenu(payload);
        setFeedback({
          type: 'info',
          text: payload.parentId && selectedParent
            ? `Added submenu "${payload.label}" under "${selectedParent.label}".`
            : `Added "${payload.label}".`,
        });
      }

      resetForm();
      await refreshMenus();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(item) {
    setBusyId(item.menuId);
    setFeedback(null);
    try {
      await updateMenu(item.menuId, { isActive: item.isActive === false });
      await refreshMenus();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item) {
    const confirmMessage =
      item.childCount > 0
        ? `Delete "${item.label}"? Its ${item.childCount} submenu(s) will move to the top level.`
        : `Delete menu item "${item.label}"?`;

    if (!window.confirm(confirmMessage)) return;

    setBusyId(item.menuId);
    setFeedback(null);
    try {
      const res = await deleteMenu(item.menuId);
      if (editingId === item.menuId) {
        resetForm();
      }
      setFeedback({
        type: 'info',
        text: res.message || `Deleted "${item.label}".`,
      });
      await refreshMenus();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSeedStarterMenus() {
    setSubmitting(true);
    setFeedback(null);
    try {
      for (const item of STARTER_MENUS) {
        await createMenu(item);
      }
      setFeedback({
        type: 'info',
        text: 'Default Home menu added.',
      });
      await refreshMenus();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  const editingHasChildren = Boolean(editingRow && editingRow.childCount > 0);
  const formHeading = editingId
    ? `Edit "${editingRow?.label || 'Navigation Link'}"`
    : selectedParent
      ? `Add Submenu under "${selectedParent.label}"`
      : 'Add Navigation Link';

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-[#A2AB73] bg-[#F9F0E0] text-stone-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-stone-900">{formHeading}</h3>
          {selectedParent && !editingId && (
            <span className="rounded-full border border-[#8e9760] bg-[#A2AB73]/25 px-3 py-0.5 text-xs font-semibold text-stone-900">
              Parent ID: <code>{selectedParent.menuId}</code>
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
            <div>
              <label
                htmlFor="menu-label"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Label
              </label>
              <input
                ref={labelInputRef}
                id="menu-label"
                type="text"
                required
                placeholder={
                  formState.parentId ? 'e.g. Web Development' : 'e.g. Services'
                }
                value={formState.label}
                onChange={(e) =>
                  setFormState({ ...formState, label: e.target.value })
                }
                className={`w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 outline-none ${theme.inputFocusClass}`}
              />
            </div>

            <div>
              <label
                htmlFor="menu-path"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Route Path
              </label>
              <input
                id="menu-path"
                type="text"
                required
                placeholder={
                  formState.parentId
                    ? 'e.g. /services/web-development'
                    : 'e.g. /services'
                }
                value={formState.path}
                onChange={(e) =>
                  setFormState({ ...formState, path: e.target.value })
                }
                className={`w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 outline-none ${theme.inputFocusClass}`}
              />
            </div>

            <div>
              <label
                htmlFor="menu-parent"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Parent Menu
              </label>
              <select
                id="menu-parent"
                disabled={editingHasChildren}
                value={formState.parentId}
                onChange={(e) =>
                  setFormState({ ...formState, parentId: e.target.value })
                }
                className={`w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none disabled:bg-stone-100 disabled:text-stone-500 ${theme.inputFocusClass}`}
              >
                <option value="">None (Top-level Header Menu)</option>
                {parentOptions.map((option) => (
                  <option key={option.menuId} value={option.menuId}>
                    {option.label} ({option.path})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="menu-icon"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Icon
              </label>
              <select
                id="menu-icon"
                value={formState.icon}
                onChange={(e) =>
                  setFormState({ ...formState, icon: e.target.value })
                }
                className={`w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none ${theme.inputFocusClass}`}
              >
                {ICON_OPTIONS.map((icon) => (
                  <option key={icon} value={icon}>
                    {icon}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="menu-order"
                className="mb-1 block text-xs font-semibold text-stone-700"
              >
                Order
              </label>
              <input
                id="menu-order"
                type="number"
                required
                value={formState.order}
                onChange={(e) =>
                  setFormState({ ...formState, order: e.target.value })
                }
                className={`w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 outline-none ${theme.inputFocusClass}`}
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm font-medium text-stone-700">
              <input
                type="checkbox"
                checked={formState.isActive}
                onChange={(e) =>
                  setFormState({ ...formState, isActive: e.target.checked })
                }
                className={`h-4 w-4 ${theme.accentCheckboxClass}`}
              />
              Active in Header
            </label>
          </div>

          {editingHasChildren && (
            <p className="mt-2.5 text-xs text-stone-500">
              This menu currently has submenus. Move or remove its submenus
              before placing it under another menu.
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${theme.primaryBtnClass}`}
            >
              {submitting
                ? 'Saving...'
                : editingId
                  ? 'Save Changes'
                  : formState.parentId
                    ? 'Add Submenu'
                    : 'Add Menu Item'}
            </button>

            {(editingId || formState.parentId) && (
              <button
                type="button"
                onClick={resetForm}
                disabled={submitting}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${theme.secondaryBtnClass}`}
              >
                Cancel
              </button>
            )}

            {menus.length === 0 && !loading && (
              <button
                type="button"
                onClick={handleSeedStarterMenus}
                disabled={submitting}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${theme.secondaryBtnClass}`}
              >
                Load Default Home Link
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="text-base font-bold text-stone-900">
            Navigation Links ({menus.length})
          </h3>
          <button
            type="button"
            onClick={refreshMenus}
            disabled={loading || refreshing}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${theme.secondaryBtnClass}`}
          >
            {loading || refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-[#F9F0E0]/60 text-xs font-semibold uppercase tracking-wider text-stone-600">
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Label</th>
                <th className="px-4 py-3">Level / Parent</th>
                <th className="px-4 py-3">Path</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {hierarchicalRows.map((item) => {
                const isBusy = busyId === item.menuId;
                const isActive = item.isActive !== false;
                const isSubmenu = item.depth > 0;

                return (
                  <tr
                    key={item.menuId}
                    className={`hover:bg-[#FFF7EB]/70 ${
                      isSubmenu ? 'bg-[#FFF7EB]/35' : ''
                    }`}
                  >
                    <td className="px-4 py-3 text-stone-700">{item.order}</td>
                    <td className="px-4 py-3 font-medium text-stone-900">
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft: `${item.depth * 1.25}rem` }}
                      >
                        {isSubmenu && (
                          <span
                            aria-hidden="true"
                            className="font-mono text-xs text-stone-400"
                          >
                            &#8627;
                          </span>
                        )}
                        <span>{item.label}</span>
                        {item.childCount > 0 && (
                          <span className="rounded-full bg-[#F9F0E0] px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                            {item.childCount} sub
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {isSubmenu ? (
                        <span className="inline-flex rounded-full border border-stone-200 bg-white px-2.5 py-0.5 font-medium text-stone-700">
                          Under {item.parentLabel}
                        </span>
                      ) : (
                        <span className="font-semibold text-stone-800">
                          Main Menu
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <code>{item.path}</code>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isActive
                            ? 'border border-[#8e9760] bg-[#A2AB73]/30 text-stone-950'
                            : 'bg-stone-200 text-stone-600'
                        }`}
                      >
                        {isActive ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {!item.parentId && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startAddSubmenu(item)}
                            className="rounded-md border border-[#8e9760] bg-[#A2AB73]/25 px-2.5 py-1 text-xs font-semibold text-stone-900 transition hover:bg-[#A2AB73] disabled:opacity-60"
                          >
                            + Submenu
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(item)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition disabled:opacity-60 ${theme.secondaryBtnClass}`}
                        >
                          {isActive ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(item)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition disabled:opacity-60 ${theme.secondaryBtnClass}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(item)}
                          className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!loading && menus.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-6 text-stone-500">
                    No navigation links yet. Add one above or click{' '}
                    <strong>Load Default Home Link</strong>.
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
