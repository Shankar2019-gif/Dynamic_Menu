import { Router } from 'express';
import * as rbacController from '../controllers/rbacController.js';
import {
  authenticate,
  requireAnyPermission,
  requirePermission,
  requireServiceToken,
} from '../middleware/authMiddleware.js';

const router = Router();

// Server-to-server authorization check (e.g. PHP pages)
router.post('/check', requireServiceToken, rbacController.checkServicePermission);

// All routes below require an authenticated user JWT
router.use(authenticate);

// Current user's authorized menu tree & permission map
router.get('/me/menus', rbacController.getMyMenus);
router.get('/me/permissions', rbacController.getMyPermissions);

// Roles management
router.get(
  '/roles',
  requireAnyPermission([
    { menuKey: 'administration.roles', permissionCode: 'view' },
    { menuKey: 'administration.permissions', permissionCode: 'view' },
    { menuKey: 'administration.users', permissionCode: 'view' },
  ]),
  rbacController.listRoles
);
router.post(
  '/roles',
  requirePermission('administration.roles', 'create'),
  rbacController.createRole
);
router.put(
  '/roles/:roleId',
  requirePermission('administration.roles', 'edit'),
  rbacController.updateRole
);
router.delete(
  '/roles/:roleId',
  requirePermission('administration.roles', 'delete'),
  rbacController.deleteRole
);

// Permission action codes catalogue
router.get(
  '/permissions',
  requireAnyPermission([
    { menuKey: 'administration.permissions', permissionCode: 'view' },
    { menuKey: 'administration.roles', permissionCode: 'view' },
    { menuKey: 'administration.users', permissionCode: 'view' },
  ]),
  rbacController.listPermissionActions
);
router.post(
  '/permissions',
  requirePermission('administration.permissions', 'create'),
  rbacController.createPermissionAction
);

// Dynamic menu & submenu catalogue management
router.get(
  '/menus',
  requireAnyPermission([
    { menuKey: 'administration.menus', permissionCode: 'view' },
    { menuKey: 'administration.permissions', permissionCode: 'view' },
    { menuKey: 'administration.users', permissionCode: 'view' },
  ]),
  rbacController.listMenus
);
router.post(
  '/menus',
  requirePermission('administration.menus', 'create'),
  rbacController.createMenu
);
router.put(
  '/menus/:menuId',
  requirePermission('administration.menus', 'edit'),
  rbacController.updateMenu
);
router.post(
  '/menus/:menuId/deactivate',
  requirePermission('administration.menus', 'edit'),
  rbacController.deactivateMenu
);
router.delete(
  '/menus/:menuId',
  requirePermission('administration.menus', 'delete'),
  rbacController.deleteMenu
);

// Role permission matrix
router.get(
  '/roles/:roleId/permissions',
  requirePermission('administration.permissions', 'view'),
  rbacController.getRolePermissions
);
router.put(
  '/roles/:roleId/permissions',
  requirePermission('administration.permissions', 'edit'),
  rbacController.updateRolePermissions
);

// User accounts, multi-role assignment, status & overrides
router.get(
  '/users',
  requirePermission('administration.users', 'view'),
  rbacController.listUsers
);
router.post(
  '/users',
  requirePermission('administration.users', 'create'),
  rbacController.createUser
);
router.put(
  '/users/:userId/roles',
  requirePermission('administration.users', 'edit'),
  rbacController.assignUserRoles
);
router.put(
  '/users/:userId/status',
  requirePermission('administration.users', 'edit'),
  rbacController.updateUserStatus
);
router.get(
  '/users/:userId/overrides',
  requireAnyPermission([
    { menuKey: 'administration.users', permissionCode: 'view' },
    { menuKey: 'administration.permissions', permissionCode: 'view' },
  ]),
  rbacController.getUserOverrides
);
router.put(
  '/users/:userId/overrides',
  requireAnyPermission([
    { menuKey: 'administration.users', permissionCode: 'edit' },
    { menuKey: 'administration.permissions', permissionCode: 'edit' },
  ]),
  rbacController.updateUserOverrides
);

// Audit logs
router.get(
  '/audit-logs',
  requirePermission('administration.audit-logs', 'view'),
  rbacController.listAuditLogs
);

export default router;
