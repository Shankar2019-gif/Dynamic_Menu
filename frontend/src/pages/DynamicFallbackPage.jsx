import { Link, useOutletContext } from 'react-router-dom';

export default function DynamicFallbackPage() {
  const { currentMenu, loading } = useOutletContext();

  if (loading && !currentMenu) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-6 text-slate-900 shadow-sm">
        <p className="text-sm font-medium text-slate-600">Loading...</p>
      </div>
    );
  }

  if (currentMenu) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-slate-900 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">
          {currentMenu.label}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Welcome to the {currentMenu.label} page at Shiwansh Solution.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex rounded-xl bg-stone-900 px-4 py-2 text-sm font-semibold text-[#FFF7EB] transition hover:bg-[#A2AB73] hover:text-stone-950"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-8 text-slate-900 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">Page Not Found</h2>
      <p className="mt-2 text-sm text-slate-600">
        The page you are looking for is unavailable or has been moved.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex rounded-xl bg-stone-900 px-4 py-2 text-sm font-semibold text-[#FFF7EB] transition hover:bg-[#A2AB73] hover:text-stone-950"
      >
        Go to Home
      </Link>
    </div>
  );
}
