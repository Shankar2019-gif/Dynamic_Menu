export default function HeaderSearchModal({
  isOpen,
  onClose,
  searchQuery,
  onSearchQueryChange,
  isAuthenticated,
  results,
  onSelectResult,
}) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search modules and navigation"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-20 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="epfo-surface w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <svg
            className="h-5 w-5 text-[#312E81]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={
              isAuthenticated
                ? 'Search authorized UPVC modules, submenus, or admin tools...'
                : 'Search portal sections, modules, or login links...'
            }
            className="w-full bg-transparent text-sm text-slate-900 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
          {results.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              No matching modules found for &quot;{searchQuery}&quot;.
            </div>
          ) : (
            results.map((result) => (
              <button
                key={`${result.id}-${result.route}`}
                type="button"
                onClick={() => onSelectResult(result.route)}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[#F4F6FC]"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {result.label}
                  </div>
                  <div className="text-xs text-slate-500">{result.subtitle}</div>
                </div>
                <span className="rounded-md bg-[#EEF0FA] px-2 py-1 font-mono text-[11px] text-[#312E81]">
                  {result.route}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
