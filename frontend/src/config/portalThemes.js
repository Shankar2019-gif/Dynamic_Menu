/**
 * Unified warm application theme shared across Admin and Super Admin views.
 */
const BASE_ADMIN_THEME = {
  workspaceClass: 'bg-[#FFF7EB] text-stone-900',
  sidebarClass:
    'bg-[#F9F0E0] text-stone-900 border-b border-stone-300/80 md:border-b-0 md:border-r',
  sidebarDividerClass: 'border-stone-300/80',
  subtitleClass: 'text-stone-600',
  navActiveClass: 'bg-stone-900 text-[#FFF7EB] font-semibold shadow-xs',
  navInactiveClass:
    'text-stone-800 hover:bg-[#A2AB73] hover:text-stone-950',
  profileCardClass: 'border border-stone-300/80 bg-[#FFF7EB]',
  topbarClass: 'border-b border-stone-300/80 bg-[#F9F0E0] text-stone-900',
  primaryBtnClass:
    'border border-[#8e9760] bg-[#A2AB73] text-stone-950 hover:bg-[#919a63]',
  secondaryBtnClass:
    'border border-stone-300 bg-[#F9F0E0] text-stone-800 hover:bg-[#A2AB73] hover:border-[#8e9760] hover:text-stone-950',
  inputFocusClass:
    'focus:border-[#8e9760] focus:ring-2 focus:ring-[#A2AB73]/35',
  accentCheckboxClass: 'accent-[#7f8854]',
  statAccentClass: 'text-[#6c7545]',
};

export const PORTAL_THEMES = {
  admin: {
    ...BASE_ADMIN_THEME,
    portalName: 'Admin Console',
    badgeLabel: 'AD',
    roleLabel: 'Admin',
    brandBadgeClass: 'bg-stone-900 text-[#FFF7EB] shadow-xs',
    rolePillClass: 'border border-stone-300 bg-white text-stone-800',
    topbarBadgeClass: 'border border-stone-300 bg-white text-stone-800',
  },
  superadmin: {
    ...BASE_ADMIN_THEME,
    portalName: 'Super Admin',
    badgeLabel: 'SA',
    roleLabel: 'Super Admin',
    brandBadgeClass:
      'border border-[#8e9760] bg-[#A2AB73] text-stone-950 shadow-xs',
    rolePillClass: 'border border-[#8e9760] bg-[#A2AB73]/30 text-stone-950',
    topbarBadgeClass: 'border border-[#8e9760] bg-[#A2AB73]/30 text-stone-950',
  },
};

export function getPortalTheme(role) {
  return role === 'superadmin' ? PORTAL_THEMES.superadmin : PORTAL_THEMES.admin;
}
