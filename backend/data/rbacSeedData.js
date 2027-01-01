/**
 * Starter UPVC RBAC seed data: roles, permission actions, menu hierarchy,
 * and initial role-permission matrices.
 */

export const ROOT_PARENT_ID = 'ROOT';

export const STARTER_ROLES = [
  {
    roleId: 'role-employee',
    name: 'Employee',
    description:
      'Production operator, installer, store staff, and sales staff with assigned operational access',
    status: 'ACTIVE',
    isSystem: true,
    legacyRole: 'user',
  },
  {
    roleId: 'role-admin',
    name: 'Admin',
    description:
      'Department manager or operations manager overseeing daily UPVC workflows',
    status: 'ACTIVE',
    isSystem: true,
    legacyRole: 'admin',
  },
  {
    roleId: 'role-super-admin',
    name: 'Super Admin',
    description:
      'Organization owner or system administrator with full RBAC and platform governance',
    status: 'ACTIVE',
    isSystem: true,
    legacyRole: 'superadmin',
  },
];

export const LEGACY_ROLE_TO_RBAC_ROLE_ID = {
  user: 'role-employee',
  admin: 'role-admin',
  superadmin: 'role-super-admin',
};

export const STARTER_PERMISSIONS = [
  {
    permissionCode: 'view',
    name: 'View',
    description: 'Open module and read records',
    sortOrder: 10,
    isSystem: true,
  },
  {
    permissionCode: 'create',
    name: 'Create',
    description: 'Create new records',
    sortOrder: 20,
    isSystem: true,
  },
  {
    permissionCode: 'edit',
    name: 'Edit',
    description: 'Modify existing records',
    sortOrder: 30,
    isSystem: true,
  },
  {
    permissionCode: 'delete',
    name: 'Delete',
    description: 'Remove records',
    sortOrder: 40,
    isSystem: true,
  },
  {
    permissionCode: 'approve',
    name: 'Approve',
    description: 'Approve quotations, orders, or requests',
    sortOrder: 50,
    isSystem: true,
  },
  {
    permissionCode: 'reject',
    name: 'Reject',
    description: 'Reject quotations, inspections, or requests',
    sortOrder: 60,
    isSystem: true,
  },
  {
    permissionCode: 'export',
    name: 'Export',
    description: 'Export CSV, Excel, or PDF data',
    sortOrder: 70,
    isSystem: true,
  },
  {
    permissionCode: 'print',
    name: 'Print',
    description: 'Print slips, cutting lists, or invoices',
    sortOrder: 80,
    isSystem: true,
  },
  {
    permissionCode: 'assign',
    name: 'Assign',
    description: 'Assign staff, teams, or roles',
    sortOrder: 90,
    isSystem: false,
  },
  {
    permissionCode: 'dispatch',
    name: 'Dispatch',
    description: 'Release shipments and dispatches',
    sortOrder: 100,
    isSystem: false,
  },
  {
    permissionCode: 'complete',
    name: 'Complete',
    description: 'Mark production or installation tasks complete',
    sortOrder: 110,
    isSystem: false,
  },
  {
    permissionCode: 'inspect',
    name: 'Inspect',
    description: 'Record quality inspection results',
    sortOrder: 120,
    isSystem: false,
  },
];

const RAW_STARTER_MENUS = [
  // 1. Dashboard
  {
    menuId: 'menu-dashboard',
    parentId: ROOT_PARENT_ID,
    menuKey: 'dashboard',
    name: 'Dashboard',
    icon: 'dashboard',
    route: '/dashboard',
    sortOrder: 1,
    isActive: true,
  },

  // 2. Master Management
  {
    menuId: 'menu-masters',
    parentId: ROOT_PARENT_ID,
    menuKey: 'masters',
    name: 'Master Management',
    icon: 'layers',
    route: '/masters',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-masters-products',
    parentId: 'menu-masters',
    menuKey: 'masters.products',
    name: 'Product Master',
    icon: 'box',
    route: '/masters/products',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-masters-upvc-profiles',
    parentId: 'menu-masters',
    menuKey: 'masters.upvc-profiles',
    name: 'UPVC Profile Master',
    icon: 'layers',
    route: '/masters/upvc-profiles',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-masters-glass',
    parentId: 'menu-masters',
    menuKey: 'masters.glass',
    name: 'Glass Master',
    icon: 'circle',
    route: '/masters/glass',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-masters-hardware',
    parentId: 'menu-masters',
    menuKey: 'masters.hardware',
    name: 'Hardware Master',
    icon: 'wrench',
    route: '/masters/hardware',
    sortOrder: 4,
    isActive: true,
  },
  {
    menuId: 'menu-masters-machines',
    parentId: 'menu-masters',
    menuKey: 'masters.machines',
    name: 'Machine Master',
    icon: 'settings',
    route: '/masters/machines',
    sortOrder: 5,
    isActive: true,
  },

  // 3. Customer Management
  {
    menuId: 'menu-customers',
    parentId: ROOT_PARENT_ID,
    menuKey: 'customers',
    name: 'Customer Management',
    icon: 'students',
    route: '/customers',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-customers-list',
    parentId: 'menu-customers',
    menuKey: 'customers.list',
    name: 'Customer List',
    icon: 'students',
    route: '/customers/list',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-customers-add',
    parentId: 'menu-customers',
    menuKey: 'customers.add',
    name: 'Add Customer',
    icon: 'plus',
    route: '/customers/add',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-customers-enquiries',
    parentId: 'menu-customers',
    menuKey: 'customers.enquiries',
    name: 'Customer Enquiries',
    icon: 'book',
    route: '/customers/enquiries',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-customers-follow-up',
    parentId: 'menu-customers',
    menuKey: 'customers.follow-up',
    name: 'Customer Follow-up',
    icon: 'calendar',
    route: '/customers/follow-up',
    sortOrder: 4,
    isActive: true,
  },

  // 4. Quotation Management
  {
    menuId: 'menu-quotations',
    parentId: ROOT_PARENT_ID,
    menuKey: 'quotations',
    name: 'Quotation Management',
    icon: 'file-text',
    route: '/quotations',
    sortOrder: 4,
    isActive: true,
  },
  {
    menuId: 'menu-quotations-create',
    parentId: 'menu-quotations',
    menuKey: 'quotations.create',
    name: 'Create Quotation',
    icon: 'plus',
    route: '/quotations/create',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-quotations-list',
    parentId: 'menu-quotations',
    menuKey: 'quotations.list',
    name: 'Quotation List',
    icon: 'file-text',
    route: '/quotations/list',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-quotations-approval',
    parentId: 'menu-quotations',
    menuKey: 'quotations.approval',
    name: 'Quotation Approval',
    icon: 'check-circle',
    route: '/quotations/approval',
    sortOrder: 3,
    isActive: true,
  },

  // 5. Order Management
  {
    menuId: 'menu-orders',
    parentId: ROOT_PARENT_ID,
    menuKey: 'orders',
    name: 'Order Management',
    icon: 'clipboard',
    route: '/orders',
    sortOrder: 5,
    isActive: true,
  },
  {
    menuId: 'menu-orders-new',
    parentId: 'menu-orders',
    menuKey: 'orders.new',
    name: 'New Orders',
    icon: 'plus',
    route: '/orders/new',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-orders-processing',
    parentId: 'menu-orders',
    menuKey: 'orders.processing',
    name: 'Order Processing',
    icon: 'settings',
    route: '/orders/processing',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-orders-tracking',
    parentId: 'menu-orders',
    menuKey: 'orders.tracking',
    name: 'Order Tracking',
    icon: 'truck',
    route: '/orders/tracking',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-orders-history',
    parentId: 'menu-orders',
    menuKey: 'orders.history',
    name: 'Order History',
    icon: 'calendar',
    route: '/orders/history',
    sortOrder: 4,
    isActive: true,
  },

  // 6. Production Management
  {
    menuId: 'menu-production',
    parentId: ROOT_PARENT_ID,
    menuKey: 'production',
    name: 'Production Management',
    icon: 'factory',
    route: '/production',
    sortOrder: 6,
    isActive: true,
  },
  {
    menuId: 'menu-production-planning',
    parentId: 'menu-production',
    menuKey: 'production.planning',
    name: 'Production Planning',
    icon: 'calendar',
    route: '/production/planning',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-production-cutting-list',
    parentId: 'menu-production',
    menuKey: 'production.cutting-list',
    name: 'Cutting List',
    icon: 'scissors',
    route: '/production/cutting-list',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-production-fabrication',
    parentId: 'menu-production',
    menuKey: 'production.fabrication',
    name: 'Fabrication',
    icon: 'wrench',
    route: '/production/fabrication',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-production-welding',
    parentId: 'menu-production',
    menuKey: 'production.welding',
    name: 'Welding',
    icon: 'wrench',
    route: '/production/welding',
    sortOrder: 4,
    isActive: true,
  },
  {
    menuId: 'menu-production-assembly',
    parentId: 'menu-production',
    menuKey: 'production.assembly',
    name: 'Assembly',
    icon: 'layers',
    route: '/production/assembly',
    sortOrder: 5,
    isActive: true,
  },
  {
    menuId: 'menu-production-status',
    parentId: 'menu-production',
    menuKey: 'production.status',
    name: 'Production Status',
    icon: 'check-circle',
    route: '/production/status',
    sortOrder: 6,
    isActive: true,
  },
  {
    menuId: 'menu-production-reports',
    parentId: 'menu-production',
    menuKey: 'production.reports',
    name: 'Production Reports',
    icon: 'reports',
    route: '/production/reports',
    sortOrder: 7,
    isActive: true,
  },

  // 7. Inventory Management
  {
    menuId: 'menu-inventory',
    parentId: ROOT_PARENT_ID,
    menuKey: 'inventory',
    name: 'Inventory Management',
    icon: 'box',
    route: '/inventory',
    sortOrder: 7,
    isActive: true,
  },
  {
    menuId: 'menu-inventory-raw-materials',
    parentId: 'menu-inventory',
    menuKey: 'inventory.raw-materials',
    name: 'Raw Material Stock',
    icon: 'box',
    route: '/inventory/raw-materials',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-inventory-glass-stock',
    parentId: 'menu-inventory',
    menuKey: 'inventory.glass-stock',
    name: 'Glass Stock',
    icon: 'box',
    route: '/inventory/glass-stock',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-inventory-hardware-stock',
    parentId: 'menu-inventory',
    menuKey: 'inventory.hardware-stock',
    name: 'Hardware Stock',
    icon: 'wrench',
    route: '/inventory/hardware-stock',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-inventory-stock-in',
    parentId: 'menu-inventory',
    menuKey: 'inventory.stock-in',
    name: 'Stock In',
    icon: 'plus',
    route: '/inventory/stock-in',
    sortOrder: 4,
    isActive: true,
  },
  {
    menuId: 'menu-inventory-stock-out',
    parentId: 'menu-inventory',
    menuKey: 'inventory.stock-out',
    name: 'Stock Out',
    icon: 'circle',
    route: '/inventory/stock-out',
    sortOrder: 5,
    isActive: true,
  },
  {
    menuId: 'menu-inventory-suppliers',
    parentId: 'menu-inventory',
    menuKey: 'inventory.suppliers',
    name: 'Supplier Management',
    icon: 'students',
    route: '/inventory/suppliers',
    sortOrder: 6,
    isActive: true,
  },

  // 8. Quality Management
  {
    menuId: 'menu-quality',
    parentId: ROOT_PARENT_ID,
    menuKey: 'quality',
    name: 'Quality Management',
    icon: 'check-circle',
    route: '/quality',
    sortOrder: 8,
    isActive: true,
  },
  {
    menuId: 'menu-quality-inspection',
    parentId: 'menu-quality',
    menuKey: 'quality.inspection',
    name: 'Quality Inspection',
    icon: 'check-circle',
    route: '/quality/inspection',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-quality-rejections',
    parentId: 'menu-quality',
    menuKey: 'quality.rejections',
    name: 'Rejection Management',
    icon: 'circle',
    route: '/quality/rejections',
    sortOrder: 2,
    isActive: true,
  },

  // 9. Dispatch & Installation
  {
    menuId: 'menu-dispatch',
    parentId: ROOT_PARENT_ID,
    menuKey: 'dispatch',
    name: 'Dispatch & Installation',
    icon: 'truck',
    route: '/dispatch',
    sortOrder: 9,
    isActive: true,
  },
  {
    menuId: 'menu-dispatch-planning',
    parentId: 'menu-dispatch',
    menuKey: 'dispatch.planning',
    name: 'Dispatch Planning',
    icon: 'truck',
    route: '/dispatch/planning',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-dispatch-schedule',
    parentId: 'menu-dispatch',
    menuKey: 'dispatch.schedule',
    name: 'Installation Schedule',
    icon: 'calendar',
    route: '/dispatch/schedule',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-dispatch-completion',
    parentId: 'menu-dispatch',
    menuKey: 'dispatch.completion',
    name: 'Installation Completion',
    icon: 'check-circle',
    route: '/dispatch/completion',
    sortOrder: 3,
    isActive: true,
  },

  // 10. Accounts & Finance
  {
    menuId: 'menu-finance',
    parentId: ROOT_PARENT_ID,
    menuKey: 'finance',
    name: 'Accounts & Finance',
    icon: 'dollar',
    route: '/finance',
    sortOrder: 10,
    isActive: true,
  },
  {
    menuId: 'menu-finance-customer-payments',
    parentId: 'menu-finance',
    menuKey: 'finance.customer-payments',
    name: 'Customer Payments',
    icon: 'dollar',
    route: '/finance/customer-payments',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-finance-supplier-payments',
    parentId: 'menu-finance',
    menuKey: 'finance.supplier-payments',
    name: 'Supplier Payments',
    icon: 'dollar',
    route: '/finance/supplier-payments',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-finance-expenses',
    parentId: 'menu-finance',
    menuKey: 'finance.expenses',
    name: 'Expenses',
    icon: 'file-text',
    route: '/finance/expenses',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-finance-invoices',
    parentId: 'menu-finance',
    menuKey: 'finance.invoices',
    name: 'Invoices',
    icon: 'file-text',
    route: '/finance/invoices',
    sortOrder: 4,
    isActive: true,
  },

  // 11. Reports
  {
    menuId: 'menu-reports',
    parentId: ROOT_PARENT_ID,
    menuKey: 'reports',
    name: 'Reports',
    icon: 'reports',
    route: '/reports',
    sortOrder: 11,
    isActive: true,
  },
  {
    menuId: 'menu-reports-sales',
    parentId: 'menu-reports',
    menuKey: 'reports.sales',
    name: 'Sales Reports',
    icon: 'reports',
    route: '/reports/sales',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-reports-production',
    parentId: 'menu-reports',
    menuKey: 'reports.production',
    name: 'Production Reports',
    icon: 'reports',
    route: '/reports/production',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-reports-inventory',
    parentId: 'menu-reports',
    menuKey: 'reports.inventory',
    name: 'Inventory Reports',
    icon: 'reports',
    route: '/reports/inventory',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-reports-financial',
    parentId: 'menu-reports',
    menuKey: 'reports.financial',
    name: 'Financial Reports',
    icon: 'reports',
    route: '/reports/financial',
    sortOrder: 4,
    isActive: true,
  },

  // 12. Administration
  {
    menuId: 'menu-administration',
    parentId: ROOT_PARENT_ID,
    menuKey: 'administration',
    name: 'Administration',
    icon: 'shield',
    route: '/admin',
    sortOrder: 12,
    isActive: true,
  },
  {
    menuId: 'menu-administration-users',
    parentId: 'menu-administration',
    menuKey: 'administration.users',
    name: 'User Management',
    icon: 'students',
    route: '/admin/users',
    sortOrder: 1,
    isActive: true,
  },
  {
    menuId: 'menu-administration-roles',
    parentId: 'menu-administration',
    menuKey: 'administration.roles',
    name: 'Role Management',
    icon: 'shield',
    route: '/admin/roles',
    sortOrder: 2,
    isActive: true,
  },
  {
    menuId: 'menu-administration-menus',
    parentId: 'menu-administration',
    menuKey: 'administration.menus',
    name: 'Menu Management',
    icon: 'settings',
    route: '/admin/menus',
    sortOrder: 3,
    isActive: true,
  },
  {
    menuId: 'menu-administration-permissions',
    parentId: 'menu-administration',
    menuKey: 'administration.permissions',
    name: 'Permission Management',
    icon: 'shield',
    route: '/admin/permissions',
    sortOrder: 4,
    isActive: true,
  },
  {
    menuId: 'menu-administration-audit-logs',
    parentId: 'menu-administration',
    menuKey: 'administration.audit-logs',
    name: 'Audit Logs',
    icon: 'file-text',
    route: '/admin/audit-logs',
    sortOrder: 5,
    isActive: true,
  },
];

const ALL_PERMISSION_CODES = STARTER_PERMISSIONS.map((p) => p.permissionCode);
const FULL_OPERATIONAL_ACTIONS = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'reject',
  'export',
  'print',
  'assign',
  'dispatch',
  'complete',
  'inspect',
];

const EMPLOYEE_PERMISSIONS_BY_KEY = {
  dashboard: ['view'],
  customers: ['view'],
  'customers.list': ['view'],
  'customers.enquiries': ['view', 'create'],
  'customers.follow-up': ['view', 'edit'],
  quotations: ['view'],
  'quotations.create': ['view', 'create'],
  'quotations.list': ['view', 'print'],
  orders: ['view'],
  'orders.tracking': ['view'],
  production: ['view'],
  'production.cutting-list': ['view', 'print'],
  'production.fabrication': ['view', 'edit', 'complete'],
  'production.welding': ['view', 'edit', 'complete'],
  'production.assembly': ['view', 'edit', 'complete'],
  'production.status': ['view', 'edit'],
  inventory: ['view'],
  'inventory.raw-materials': ['view'],
  'inventory.glass-stock': ['view'],
  'inventory.hardware-stock': ['view'],
  'inventory.stock-in': ['view', 'create'],
  'inventory.stock-out': ['view', 'create'],
  quality: ['view'],
  'quality.inspection': ['view', 'create', 'inspect'],
  dispatch: ['view'],
  'dispatch.schedule': ['view'],
  'dispatch.completion': ['view', 'edit', 'complete'],
};

const ADMIN_LIMITED_PERMISSIONS_BY_KEY = {
  administration: ['view'],
  'administration.users': ['view', 'create', 'edit'],
};

function buildStarterMenusWithRoleOrders(rawMenus) {
  const menus = rawMenus.map((m) => ({
    ...m,
    orderScheme: 'v2',
    roleSortOrders: {},
  }));

  const roleHasView = {
    'role-super-admin': () => true,
    'role-admin': (menuKey) =>
      !menuKey.startsWith('administration') ||
      Boolean(ADMIN_LIMITED_PERMISSIONS_BY_KEY[menuKey]?.includes('view')),
    'role-employee': (menuKey) =>
      Boolean(EMPLOYEE_PERMISSIONS_BY_KEY[menuKey]?.includes('view')),
  };

  for (const [roleId, isVisible] of Object.entries(roleHasView)) {
    const byParent = new Map();
    for (const menu of menus) {
      if (!isVisible(menu.menuKey)) continue;
      const pid = menu.parentId || ROOT_PARENT_ID;
      if (!byParent.has(pid)) byParent.set(pid, []);
      byParent.get(pid).push(menu);
    }

    for (const siblings of byParent.values()) {
      siblings.sort((a, b) => a.sortOrder - b.sortOrder);
      siblings.forEach((menu, index) => {
        menu.roleSortOrders[roleId] = index + 1;
      });
    }
  }

  return menus;
}

export const STARTER_MENUS = buildStarterMenusWithRoleOrders(RAW_STARTER_MENUS);

/** Build starter `RbacRolePermissions` items for Employee, Admin, and Super Admin. */
export function buildStarterRolePermissionItems({
  menus = STARTER_MENUS,
  updatedBy = 'system-seed',
  updatedAt = new Date().toISOString(),
} = {}) {
  const items = [];

  function pushGrants(roleId, menu, codes) {
    for (const permissionCode of codes) {
      items.push({
        roleId,
        menuPermissionKey: `${menu.menuId}#${permissionCode}`,
        menuId: menu.menuId,
        menuKey: menu.menuKey,
        permissionCode,
        effect: 'ALLOW',
        updatedBy,
        updatedAt,
      });
    }
  }

  for (const menu of menus) {
    // Super Admin receives explicit auditable grants across all menus and actions.
    pushGrants('role-super-admin', menu, ALL_PERMISSION_CODES);

    // Admin receives full operational access and limited User Management (no role/menu/perm/audit admin).
    if (menu.menuKey.startsWith('administration')) {
      const adminActions = ADMIN_LIMITED_PERMISSIONS_BY_KEY[menu.menuKey];
      if (adminActions) {
        pushGrants('role-admin', menu, adminActions);
      }
    } else {
      pushGrants('role-admin', menu, FULL_OPERATIONAL_ACTIONS);
    }

    // Employee receives assigned operational self-service access.
    const employeeActions = EMPLOYEE_PERMISSIONS_BY_KEY[menu.menuKey];
    if (employeeActions) {
      pushGrants('role-employee', menu, employeeActions);
    }
  }

  return items;
}
