import { Link } from 'react-router-dom';

export default function UserFooter({ menus }) {
  const year = new Date().getFullYear();
  const topLevelMenus = menus.filter((item) => !item.parentId);

  return (
    <footer className="border-t border-stone-300/80 bg-[#F9F0E0] text-stone-700">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-stone-900 text-xs font-bold text-[#FFF7EB]">
              SS
            </span>
            <span className="text-sm font-bold text-stone-900">
              Shiwansh Solution
            </span>
          </div>
          <p className="mt-1.5 text-xs text-stone-600">
            Building reliable web, cloud, and digital products for modern
            businesses.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          {topLevelMenus.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs">
              {topLevelMenus.map((item) => (
                <Link
                  key={item.menuId}
                  to={item.path}
                  className="rounded-md px-2 py-1 font-medium text-stone-700 transition hover:bg-[#A2AB73] hover:text-stone-950"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          )}
          <div className="text-xs text-stone-500">
            &copy; {year} Shiwansh Solution. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
