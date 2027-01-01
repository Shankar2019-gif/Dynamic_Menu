import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import MenuIcon from './MenuIcon.jsx';

export default function EpfoFooter() {
  const { isAuthenticated, flatMenus } = useAuth();

  return (
    <div className="mt-auto">
      {/* EPFO Dark Support Strip */}
      <section className="bg-[#151515] px-4 py-10 text-white sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Need Role Access or Module Support?
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              All UPVC menus, action buttons, and user overrides are dynamically enforced via DynamoDB RBAC policies.
            </p>
          </div>
          <Link
            to={isAuthenticated ? '/admin/users' : '/login'}
            className="epfo-keep-color inline-flex items-center gap-2 rounded-full border border-white px-6 py-2.5 text-sm font-medium text-white transition hover:bg-white hover:text-[#151515]"
          >
            <span>{isAuthenticated ? 'Manage Access & Users' : 'Sign In to Portal'}</span>
            <span>&rarr;</span>
          </Link>
        </div>
      </section>

      {/* EPFO Multi-Column Dark Footer */}
      <footer className="bg-[#161616] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-1">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[#312E81] text-white">
                  <MenuIcon name="factory" className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-bold text-white">
                    Shiwansh UPVC
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Enterprise RBAC Portal
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-1.5 text-xs text-slate-400">
                <div>
                  Authorized Menus:{' '}
                  <strong className="text-white">
                    {isAuthenticated ? flatMenus.length : 'Public View'}
                  </strong>
                </div>
                <div>Policy Engine: DynamoDB RBAC v2</div>
                <div>Last Updated: December 29, 2026</div>
              </div>
            </div>

            <div>
              <h5 className="mb-3 text-sm font-semibold text-white">About</h5>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <Link to="/" className="hover:text-white">
                    Enterprise Overview
                  </Link>
                </li>
                <li>
                  <Link to="/dashboard" className="hover:text-white">
                    Operations Dashboard
                  </Link>
                </li>
                <li>
                  <Link to="/masters" className="hover:text-white">
                    UPVC Master Catalogue
                  </Link>
                </li>
                <li>
                  <Link to="/reports" className="hover:text-white">
                    Executive Reports
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h5 className="mb-3 text-sm font-semibold text-white">
                Operations
              </h5>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <Link to="/customers" className="hover:text-white">
                    Customer Management
                  </Link>
                </li>
                <li>
                  <Link to="/quotations" className="hover:text-white">
                    Quotation Management
                  </Link>
                </li>
                <li>
                  <Link to="/production" className="hover:text-white">
                    Production &amp; Cutting List
                  </Link>
                </li>
                <li>
                  <Link to="/dispatch" className="hover:text-white">
                    Dispatch &amp; Installation
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h5 className="mb-3 text-sm font-semibold text-white">
                RBAC Governance
              </h5>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <Link to="/admin/users" className="hover:text-white">
                    User Management
                  </Link>
                </li>
                <li>
                  <Link to="/admin/roles" className="hover:text-white">
                    Role Management
                  </Link>
                </li>
                <li>
                  <Link to="/admin/menus" className="hover:text-white">
                    Menu Management
                  </Link>
                </li>
                <li>
                  <Link to="/admin/permissions" className="hover:text-white">
                    Permission Matrix
                  </Link>
                </li>
                <li>
                  <Link to="/admin/audit-logs" className="hover:text-white">
                    Audit Logs
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-indigo-200">
                <span>Powered By</span>
                <span className="font-bold text-white">Shiwansh RBAC Core</span>
              </div>
              <div className="mt-4">
                <div className="text-xs font-semibold text-white">Contact Us</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Shiwansh UPVC Industrial Hub, Office Block-II, New Delhi - 110023
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 bg-[#111111]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-400 sm:px-6 lg:px-8">
            <p>
              &copy; 2026 Shiwansh Solution &middot; UPVC ERP &amp; Dynamic RBAC System. All rights reserved.
            </p>
            <div className="flex items-center gap-5">
              <Link to="/" className="hover:text-white">
                Terms &amp; Conditions
              </Link>
              <Link to="/" className="hover:text-white">
                Privacy Policy
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
