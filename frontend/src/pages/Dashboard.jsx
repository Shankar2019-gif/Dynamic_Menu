import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { user, openLogin, openRegister } = useAuth();

  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-stone-300/70 bg-slate-950 bg-cover bg-center shadow-xl"
      style={{ backgroundImage: "url('/images/hero-bg.jpg')" }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/65 to-slate-950/45"
      />

      <div className="relative z-10 max-w-3xl p-8 sm:p-12 lg:p-16">
        <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-amber-100">
          Shiwansh Solution
        </span>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
          Smart Software &amp; Cloud Solutions for Growing Teams
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
          We design and build modern web platforms, scalable cloud systems, and
          dependable digital tools tailored for your organization.
        </p>

        {!user && (
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openLogin()}
              className="rounded-xl border-2 border-[#A2AB73] bg-[#A2AB73]/25 px-6 py-3 text-sm font-semibold text-[#FFF7EB] shadow-lg transition hover:bg-[#A2AB73] hover:text-stone-950"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => openRegister()}
              className="rounded-xl border border-[#8e9760] bg-[#A2AB73] px-6 py-3 text-sm font-semibold text-stone-950 shadow-lg transition hover:bg-[#b5be87]"
            >
              Create Account
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
