export const QUICK_WORKFLOW_STRIP = [
  { label: 'UPVC Profile Master', icon: 'layers', route: '/masters/upvc-profiles' },
  { label: 'Create Quotation', icon: 'plus', route: '/quotations/create' },
  { label: 'Cutting List', icon: 'scissors', route: '/production/cutting-list' },
  { label: 'Stock In / Out', icon: 'box', route: '/inventory/stock-in' },
  { label: 'Quality Inspection', icon: 'check-circle', route: '/quality/inspection' },
  { label: 'Role Matrix', icon: 'shield', route: '/admin/permissions' },
  { label: 'Audit Logs', icon: 'file-text', route: '/admin/audit-logs' },
];

export const MARQUEE_UPDATES = [
  'UPVC ERP RBAC v2 Active: Menus & buttons dynamically follow DynamoDB role-permission matrices.',
  'Multi-Role Union + Explicit User DENY Overrides enforced on both UI routes and Express APIs.',
  'Production Cutting Lists, Fabrication, Welding & Assembly workflows organized per role.',
  'Every User, Role, Menu, Matrix & Status change writes an immutable audit log entry.',
];

export const SERVICE_CATEGORIES = [
  {
    id: 'employees',
    label: 'For Employees',
    cards: [
      {
        title: 'Customer Enquiries & Follow-ups',
        desc: 'Log new UPVC window/door leads, track follow-up schedules, and review client profiles.',
        cta: 'Open Customers',
        route: '/customers/enquiries',
        icon: 'students',
        accent: 'orange',
      },
      {
        title: 'Create UPVC Quotations',
        desc: 'Prepare itemized profile, glass, and hardware quotations and print client copies.',
        cta: 'Create Quotation',
        route: '/quotations/create',
        icon: 'file-text',
        accent: 'teal',
      },
      {
        title: 'Production Cutting Lists',
        desc: 'View and print machine-ready cutting optimization sheets for fabrication teams.',
        cta: 'View Cutting List',
        route: '/production/cutting-list',
        icon: 'scissors',
        accent: 'purple',
      },
      {
        title: 'Fabrication, Welding & Assembly',
        desc: 'Update real-time shop-floor stage progress and mark UPVC frames completed.',
        cta: 'Track Fabrication',
        route: '/production/fabrication',
        icon: 'factory',
        accent: 'green',
      },
      {
        title: 'Inventory Stock In / Out',
        desc: 'Record UPVC profile lengths, glass panes, and hardware issue transactions.',
        cta: 'Open Inventory',
        route: '/inventory/raw-materials',
        icon: 'box',
        accent: 'blue',
      },
      {
        title: 'Quality Inspection',
        desc: 'Run corner-weld, glazing bead, and hardware checks before dispatch clearance.',
        cta: 'Inspect Quality',
        route: '/quality/inspection',
        icon: 'check-circle',
        accent: 'red',
      },
      {
        title: 'Dispatch & Installation',
        desc: 'View site installation schedules and submit signed completion status.',
        cta: 'Open Dispatch',
        route: '/dispatch/schedule',
        icon: 'truck',
        accent: 'yellow',
      },
    ],
  },
  {
    id: 'managers',
    label: 'For Managers & Admins',
    cards: [
      {
        title: 'UPVC Master Management',
        desc: 'Configure Products, UPVC Profiles, Glass Specs, Hardware & Machines.',
        cta: 'Open Masters',
        route: '/masters',
        icon: 'layers',
        accent: 'purple',
      },
      {
        title: 'Quotation Approvals',
        desc: 'Review commercial pricing margins and approve or reject pending customer quotes.',
        cta: 'Review Approvals',
        route: '/quotations/approval',
        icon: 'check-circle',
        accent: 'green',
      },
      {
        title: 'Order Processing & History',
        desc: 'Convert approved quotes into production orders and monitor delivery timelines.',
        cta: 'Manage Orders',
        route: '/orders/processing',
        icon: 'clipboard',
        accent: 'blue',
      },
      {
        title: 'Production Planning',
        desc: 'Schedule shop-floor capacity, assign teams, and review plant output reports.',
        cta: 'Open Planning',
        route: '/production/planning',
        icon: 'calendar',
        accent: 'orange',
      },
      {
        title: 'Accounts, Invoices & Payments',
        desc: 'Track customer receipts, supplier payouts, plant expenses, and tax invoices.',
        cta: 'Open Finance',
        route: '/finance/invoices',
        icon: 'dollar',
        accent: 'teal',
      },
      {
        title: 'Executive Analytics & Reports',
        desc: 'Export Sales, Production, Inventory, and Financial performance reports.',
        cta: 'View Reports',
        route: '/reports/sales',
        icon: 'reports',
        accent: 'red',
      },
      {
        title: 'User Onboarding',
        desc: 'Create operator, sales, or manager accounts and assign operational roles.',
        cta: 'Manage Users',
        route: '/admin/users',
        icon: 'students',
        accent: 'yellow',
      },
    ],
  },
  {
    id: 'governance',
    label: 'Governance & RBAC',
    cards: [
      {
        title: 'User & Multi-Role Assignment',
        desc: 'Assign multiple roles per user, activate/deactivate accounts, and manage DENY overrides.',
        cta: 'User Management',
        route: '/admin/users',
        icon: 'users',
        accent: 'blue',
      },
      {
        title: 'Role Management',
        desc: 'Create custom functional roles (e.g. Sales Lead, QC Inspector) or toggle role status.',
        cta: 'Role Management',
        route: '/admin/roles',
        icon: 'shield',
        accent: 'purple',
      },
      {
        title: 'Dynamic Menu Catalogue',
        desc: 'Add, reorder, nest, or deactivate UPVC modules and submenus live in DynamoDB.',
        cta: 'Menu Management',
        route: '/admin/menus',
        icon: 'settings',
        accent: 'teal',
      },
      {
        title: 'Role Permission Matrix',
        desc: 'Configure granular View, Create, Edit, Delete, Approve & Custom actions per menu.',
        cta: 'Permission Matrix',
        route: '/admin/permissions',
        icon: 'lock',
        accent: 'green',
      },
      {
        title: 'Immutable Audit Logs',
        desc: 'Trace every role assignment, permission change, and user status update by actor.',
        cta: 'View Audit Logs',
        route: '/admin/audit-logs',
        icon: 'file-text',
        accent: 'orange',
      },
    ],
  },
];

export const CARD_ACCENTS = {
  orange: { iconBg: 'bg-orange-50 text-[#DD6B00] border-orange-200', cta: 'text-[#DD6B00]' },
  teal: { iconBg: 'bg-teal-50 text-[#008484] border-teal-200', cta: 'text-[#008484]' },
  purple: { iconBg: 'bg-violet-50 text-[#3A00C0] border-violet-200', cta: 'text-[#3A00C0]' },
  green: { iconBg: 'bg-emerald-50 text-[#2B8E00] border-emerald-200', cta: 'text-[#2B8E00]' },
  blue: { iconBg: 'bg-blue-50 text-[#0B55F5] border-blue-200', cta: 'text-[#0B55F5]' },
  red: { iconBg: 'bg-fuchsia-50 text-[#8E0082] border-fuchsia-200', cta: 'text-[#8E0082]' },
  yellow: { iconBg: 'bg-amber-50 text-[#D99606] border-amber-200', cta: 'text-[#D99606]' },
};

export const GOVERNANCE_PILLARS = [
  {
    title: 'Dynamic Menu Tree',
    icon: 'settings',
    route: '/admin/menus',
    cta: 'Configure Menus →',
    desc: "Sidebar and topbar navigation build live from DynamoDB based on each user's active roles, parent containers, and menu activation flags.",
  },
  {
    title: 'Action-Level Matrix',
    icon: 'shield',
    route: '/admin/permissions',
    cta: 'Open Role Matrix →',
    desc: 'Control View, Create, Edit, Delete, Approve, Reject, Export, Print, Assign, Dispatch, Complete, and Inspect per menu and submenu.',
  },
  {
    title: 'Auditable History',
    icon: 'file-text',
    route: '/admin/audit-logs',
    cta: 'Inspect Audit Logs →',
    desc: 'Every role creation, menu toggle, user status change, and matrix edit records who made the change and when in RbacAuditLogs.',
  },
];

export const FAQ_TABS = [
  {
    id: 'employee',
    label: 'Employee Access',
    items: [
      {
        q: 'How are sidebar and topbar menus populated after I sign in?',
        a: 'Once authenticated, the frontend requests GET /api/rbac/me/menus. Only active menus where your assigned roles hold "view" permission (or a child submenu is granted) are returned and rendered.',
      },
      {
        q: 'Why do I see View on Cutting List but not Delete or Approve?',
        a: 'Permissions are granular per action code (view, create, edit, delete, approve, reject, export, print, assign, dispatch, complete, inspect). Action buttons check your exact permissionsByMenuKey map.',
      },
    ],
  },
  {
    id: 'admin',
    label: 'Admin Operations',
    items: [
      {
        q: 'Can one user hold multiple roles at the same time?',
        a: 'Yes. Through RbacUserRoles, a user can hold multiple active roles (for example Employee + Quality Lead). Effective access merges ALLOW grants across all active roles.',
      },
      {
        q: 'How quickly do role or permission updates take effect?',
        a: 'Every role-permission or user-role change increments authorizationVersion on the user record in DynamoDB and invalidates the cache, so the very next request reflects the new policy.',
      },
    ],
  },
  {
    id: 'rbac',
    label: 'RBAC Security',
    items: [
      {
        q: 'How do user-level DENY overrides work?',
        a: 'Explicit user overrides stored in RbacUserPermissionOverrides always take precedence over role ALLOW grants, allowing fine-grained exceptions without creating one-off roles.',
      },
      {
        q: 'Is security enforced on the backend or only in the React UI?',
        a: 'Both. The React UI hides unauthorized menus and buttons, while every Express route enforces requirePermission(menuKey, permissionCode) against DynamoDB on the server.',
      },
    ],
  },
];
