import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import MenuIcon from './MenuIcon.jsx';

export function AccessDeniedCard({
  menuKey,
  permissionCode = 'view',
  title = 'Access Restricted by RBAC Policy',
  message,
}) {
  const { roles, user } = useAuth();

  return (
    <div className="epfo-surface mx-auto max-w-2xl rounded-2xl border border-rose-200 bg-white p-8 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600">
          <MenuIcon name="lock" className="h-6 w-6" />
        </div>
        <div className="flex-1">
          <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
            403 &middot; Permission Denied
          </span>
          <h2 className="mt-2 text-xl font-bold text-slate-900">{title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {message ||
              `Your account (${user?.email || 'signed-in user'}) does not hold the required permission to access this module.`}
          </p>

          <div className="mt-4 rounded-xl border border-slate-200 bg-[#F4F6FC] p-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">
                Required Permission:
              </span>
              <code>
                {menuKey}:{permissionCode}
              </code>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-700">
                Active Roles:
              </span>
              {roles.length === 0 ? (
                <span className="text-slate-500">None</span>
              ) : (
                roles.map((r) => (
                  <span
                    key={r.roleId}
                    className="rounded-full bg-[#312E81] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                  >
                    {r.name}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/dashboard"
              className="epfo-keep-color rounded-xl bg-[#312E81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#252269]"
            >
              Go to Dashboard
            </Link>
            <Link
              to="/"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Back to Portal Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PermissionGuard({
  menuKey,
  permissionCode = 'view',
  anyOf = null,
  fallback = null,
  children,
}) {
  const { loading, can, canAny } = useAuth();

  if (loading) {
    return (
      <div className="epfo-surface rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Verifying RBAC permissions...
      </div>
    );
  }

  const allowed = Array.isArray(anyOf)
    ? canAny(anyOf)
    : can(menuKey, permissionCode);

  if (!allowed) {
    return (
      fallback || (
        <AccessDeniedCard
          menuKey={
            menuKey ||
            (Array.isArray(anyOf) ? anyOf.map((c) => c.menuKey).join(' | ') : '')
          }
          permissionCode={permissionCode}
        />
      )
    );
  }

  return children;
}
