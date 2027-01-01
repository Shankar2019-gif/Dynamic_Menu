import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EpfoFooter from '../components/EpfoFooter.jsx';
import EpfoHeader from '../components/EpfoHeader.jsx';
import MenuIcon from '../components/MenuIcon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  CARD_ACCENTS,
  FAQ_TABS,
  GOVERNANCE_PILLARS,
  MARQUEE_UPDATES,
  QUICK_WORKFLOW_STRIP,
  SERVICE_CATEGORIES,
} from '../data/homeContent.js';

export default function EpfoHomePage() {
  const { isAuthenticated, user, roles } = useAuth();
  const [activeServiceTab, setActiveServiceTab] = useState('employees');
  const [moduleSearch, setModuleSearch] = useState('');
  const [activeFaqTab, setActiveFaqTab] = useState('employee');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const selectedCategory = useMemo(
    () =>
      SERVICE_CATEGORIES.find((cat) => cat.id === activeServiceTab) ||
      SERVICE_CATEGORIES[0],
    [activeServiceTab]
  );

  const filteredCards = useMemo(() => {
    const q = moduleSearch.trim().toLowerCase();
    if (!q) return selectedCategory.cards;
    return SERVICE_CATEGORIES.flatMap((c) => c.cards).filter(
      (card) =>
        card.title.toLowerCase().includes(q) ||
        card.desc.toLowerCase().includes(q)
    );
  }, [moduleSearch, selectedCategory]);

  const activeFaqGroup =
    FAQ_TABS.find((t) => t.id === activeFaqTab) || FAQ_TABS[0];

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#212121]">
      <EpfoHeader />

      <main id="main-content" className="flex-1">
        <section
          className="relative overflow-hidden border-b border-slate-200"
          style={{
            background:
              'linear-gradient(125deg, #EEF0FA 0%, #FFFFFF 52%, #F6E9F7 100%)',
          }}
        >
          <div className="mx-auto max-w-7xl px-4 pb-10 pt-10 sm:px-6 lg:px-8 lg:pt-14">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-base font-semibold tracking-wide text-[#312E81] sm:text-xl">
                  WELCOME TO SHIWANSH UPVC ERP
                </p>
                <h1 className="mt-2 text-3xl font-bold leading-tight text-[#212121] sm:text-4xl lg:text-[40px]">
                  Your Gateway to{' '}
                  <span className="text-[#962982]">UPVC Manufacturing</span>,
                  Operations &amp; Role-Based Governance
                </h1>
                <div className="epfo-gradient-divider my-5" />
                <p className="max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base">
                  Seamlessly manage UPVC Profiles, Quotations, Fabrication Cutting
                  Lists, Inventory, Quality Inspections, Dispatch &amp; RBAC
                  Policies digitally — tailored automatically for Employees,
                  Operations Managers, and System Administrators.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3.5">
                  {isAuthenticated ? (
                    <>
                      <Link
                        to="/dashboard"
                        className="epfo-keep-color rounded-lg bg-[#312E81] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#252269]"
                      >
                        Open Authorized Workspace &rarr;
                      </Link>
                      <span className="rounded-lg border border-[#312E81]/25 bg-white px-4 py-2 text-xs font-semibold text-[#312E81]">
                        Signed in as {user?.name} ({roles.map((r) => r.name).join(', ')})
                      </span>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/login?role=employee"
                        className="epfo-keep-color rounded-lg bg-[#312E81] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#252269]"
                      >
                        Sign In to ERP
                      </Link>
                      <Link
                        to="/login?role=superadmin"
                        className="rounded-lg border border-[#312E81] bg-white px-6 py-2.5 text-sm font-semibold text-[#312E81] transition hover:bg-[#312E81] hover:text-white"
                      >
                        RBAC Governance Console
                      </Link>
                    </>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="epfo-surface rounded-2xl border border-indigo-100 bg-white/95 p-6 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#312E81]">
                      Live RBAC Access Architecture
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      DynamoDB Active
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {[
                      { value: '12', label: 'UPVC ERP Modules', color: 'text-[#312E81]' },
                      { value: '42+', label: 'Hierarchical Submenus', color: 'text-[#962982]' },
                      { value: '12', label: 'Action Permissions', color: 'text-[#008484]' },
                      { value: '100%', label: 'Audit Log Coverage', color: 'text-[#DD6B00]' },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl border border-slate-200 bg-[#F4F6FC] p-3.5"
                      >
                        <div className={`text-2xl font-bold ${stat.color}`}>
                          {stat.value}
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-slate-600">
                          {stat.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="epfo-surface mt-10 overflow-hidden rounded-2xl border border-indigo-200/70 bg-white shadow-md">
              <div className="flex flex-col sm:flex-row sm:items-center">
                <div className="flex shrink-0 items-center justify-center bg-[#312E81] px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-white sm:py-4">
                  Quick Access
                </div>
                <div className="grid flex-1 grid-cols-2 divide-y divide-slate-100 sm:grid-cols-4 sm:divide-x sm:divide-y-0 lg:grid-cols-7">
                  {QUICK_WORKFLOW_STRIP.map((item) => (
                    <Link
                      key={item.route}
                      to={item.route}
                      className="flex items-center gap-2 px-3.5 py-3 text-xs font-medium text-slate-700 transition hover:bg-[#F4F6FC] hover:text-[#312E81]"
                    >
                      <span className="text-[#312E81]">
                        <MenuIcon name={item.icon} className="h-4 w-4" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="updates" className="border-b border-slate-200 bg-[#F4F5FE] py-3">
          <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
            <div className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#312E81] px-3.5 py-1.5 text-xs font-semibold text-white">
              <span>What&apos;s New</span>
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="epfo-marquee-track gap-12 text-xs font-medium text-slate-700">
                {[...MARQUEE_UPDATES, ...MARQUEE_UPDATES].map((text, idx) => (
                  <span key={idx} className="inline-flex items-center gap-2 whitespace-nowrap">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#962982]" />
                    <span>{text}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="modules" className="bg-white py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-[#212121] sm:text-3xl">
                <span className="text-[#2F2F85]">UPVC ERP</span> and You
              </h2>
              <p className="epfo-muted mx-auto mt-2 max-w-2xl text-sm text-[#3E3F66]">
                Select your stakeholder group to explore dynamic role-based modules across manufacturing, sales, finance, and governance.
              </p>

              <div className="mt-6 flex flex-col items-center justify-between gap-4 md:flex-row">
                <div className="flex flex-wrap justify-center gap-3">
                  {SERVICE_CATEGORIES.map((tab) => {
                    const active = tab.id === activeServiceTab && !moduleSearch.trim();
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setActiveServiceTab(tab.id);
                          setModuleSearch('');
                        }}
                        className={`rounded-full border px-5 py-2 text-xs font-semibold transition sm:text-sm ${
                          active
                            ? 'epfo-keep-color border-[#2F2F85] bg-[#2F2F85] text-white'
                            : 'border-slate-300 bg-white text-[#393939] hover:border-[#2F2F85] hover:text-[#2F2F85]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full max-w-xs">
                  <input
                    type="search"
                    value={moduleSearch}
                    onChange={(e) => setModuleSearch(e.target.value)}
                    placeholder="Search UPVC module or action..."
                    className="w-full rounded-xl border border-[#C5C5C5] bg-white px-4 py-2.5 pr-10 text-xs text-slate-800 outline-none focus:border-[#312E81]"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-2.5 text-slate-400">
                    🔍
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {filteredCards.map((card) => {
                const palette = CARD_ACCENTS[card.accent] || CARD_ACCENTS.blue;
                return (
                  <div
                    key={card.title}
                    className="epfo-surface flex flex-col justify-between rounded-2xl border border-[#EEEEEE] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:shadow-lg"
                  >
                    <div>
                      <div
                        className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl border ${palette.iconBg}`}
                      >
                        <MenuIcon name={card.icon} className="h-6 w-6" />
                      </div>
                      <h3 className="text-lg font-semibold leading-snug text-[#212121]">
                        {card.title}
                      </h3>
                      <p className="epfo-muted mt-2 text-xs leading-relaxed text-[#5D5D5D]">
                        {card.desc}
                      </p>
                    </div>

                    <Link
                      to={card.route}
                      className={`mt-5 inline-flex items-center gap-2 text-xs font-bold ${palette.cta} hover:underline`}
                    >
                      <span>{card.cta}</span>
                      <span>&rsaquo;</span>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="about-erp" className="bg-[#F4F6FC] py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-[#2F2F85] px-6 py-7 text-white shadow-md">
              <div className="grid gap-6 text-center sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-white/25">
                {[
                  { title: '8 DynamoDB Tables', desc: 'Roles, Menus, Permissions, Matrices, Overrides & Logs' },
                  { title: 'Multi-Role Union', desc: 'Combine multiple operational roles per employee seamlessly' },
                  { title: 'DENY Overrides', desc: 'User-level DENY always overrides role ALLOW policies' },
                  { title: 'Zero Lockout Guard', desc: 'Super Admin protection & anti-escalation validation' },
                ].map((stat) => (
                  <div key={stat.title}>
                    <div className="text-2xl font-bold">{stat.title}</div>
                    <p className="mt-1 text-xs text-indigo-100">{stat.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div id="benefits" className="mt-12">
              <h2 className="text-center text-2xl font-bold text-[#212121] sm:text-3xl">
                Key <span className="text-[#3A2F80]">Governance Pillars</span>
              </h2>
              <div className="mt-8 grid gap-6 md:grid-cols-3">
                {GOVERNANCE_PILLARS.map((pillar) => (
                  <div
                    key={pillar.title}
                    className="epfo-surface rounded-2xl border border-[#E4E4E4] bg-white p-6 shadow-[0_10px_20px_rgba(50,50,50,0.08)] transition hover:-translate-y-1"
                  >
                    <div className="flex items-center gap-4">
                      <div className="grid h-14 w-14 place-items-center rounded-full bg-[#F3F3FD] text-[#2E2D75]">
                        <MenuIcon name={pillar.icon} className="h-6 w-6" />
                      </div>
                      <h3 className="text-base font-bold text-[#2E2D75]">
                        {pillar.title}
                      </h3>
                    </div>
                    <p className="epfo-muted mt-4 text-xs leading-relaxed text-slate-600">
                      {pillar.desc}
                    </p>
                    <Link
                      to={pillar.route}
                      className="mt-4 inline-block text-xs font-bold text-[#2E2D75] hover:underline"
                    >
                      {pillar.cta}
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="bg-white py-14">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-2xl font-bold text-[#222222] sm:text-3xl">
                Frequently Asked <span className="text-[#2F2FA2]">Questions</span>
              </h2>
              <Link
                to="/login"
                className="rounded-lg border border-[#2F2FA2] px-4 py-1.5 text-xs font-semibold text-[#2F2FA2] transition hover:bg-[#2F2FA2] hover:text-white"
              >
                Open Portal
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              {FAQ_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveFaqTab(tab.id);
                    setOpenFaqIdx(0);
                  }}
                  className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                    activeFaqTab === tab.id
                      ? 'epfo-keep-color border-[#2F2FA2] bg-[#2F2FA2] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-[#2F2FA2]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-6 divide-y divide-slate-200 border-t border-slate-200">
              {activeFaqGroup.items.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={faq.q} className="py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 sm:text-base"
                    >
                      <span>{faq.q}</span>
                      <span className="text-xl font-normal text-[#312E81]">
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="epfo-muted mt-2.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <EpfoFooter />
    </div>
  );
}
