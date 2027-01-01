import * as rbacMatrixService from '../services/rbacMatrixService.js';
import * as rbacMenuService from '../services/rbacMenuService.js';
import * as rbacRoleService from '../services/rbacRoleService.js';
import * as rbacService from '../services/rbacService.js';
import * as rbacUserService from '../services/rbacUserService.js';
import { verifyAuthToken } from '../utils/authCrypto.js';
import { validateCredentials } from '../utils/validation.js';

/* -------------------------------------------------------------------------- */
/*                              CALLER / SELF RBAC                            */
/* -------------------------------------------------------------------------- */

export async function getMyMenus(req, res, next) {
  try {
    const payload = await rbacService.buildAuthorizedMenuTree(req.user.userId);
    if (!payload.user) {
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists.',
      });
    }
    if (payload.user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        code: 'USER_INACTIVE',
        message: 'This user account is inactive.',
      });
    }

    return res.status(200).json({
      success: true,
      user: payload.user,
      roles: payload.roles,
      menus: payload.menus,
      permissionsByMenuKey: payload.permissionsByMenuKey,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyPermissions(req, res, next) {
  try {
    const access = await rbacService.getUserEffectiveAccess(req.user.userId);
    if (!access.user) {
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists.',
      });
    }
    if (!access.active) {
      return res.status(403).json({
        success: false,
        code: 'USER_INACTIVE',
        message: 'This user account is inactive.',
      });
    }

    return res.status(200).json({
      success: true,
      user: access.user,
      roles: access.roles,
      permissionsByMenuKey: access.permissionsByMenuKey,
      permissionsByMenuId: access.permissionsByMenuId,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Trusted server-to-server authorization check (e.g., for PHP integration).
 * Derives end-user identity strictly from a verified JWT in `x-user-token` or `body.userToken`.
 */
export async function checkServicePermission(req, res, next) {
  try {
    const userToken =
      req.headers['x-user-token'] || req.body?.userToken || '';
    const decoded = verifyAuthToken(String(userToken));
    if (!decoded?.sub) {
      return res.status(401).json({
        success: false,
        allowed: false,
        message: 'Valid user assertion token (userToken) is required.',
      });
    }

    const menuKey = String(req.body?.menuKey || '').trim();
    const permissionCode = String(req.body?.permissionCode || '').trim();
    if (!menuKey || !permissionCode) {
      return res.status(400).json({
        success: false,
        allowed: false,
        message: 'Fields "menuKey" and "permissionCode" are required.',
      });
    }

    const allowed = await rbacService.hasPermission({
      userId: decoded.sub,
      menuKey,
      permissionCode,
    });

    if (!allowed) {
      return res.status(403).json({
        success: false,
        allowed: false,
        code: 'PERMISSION_DENIED',
        userId: decoded.sub,
        menuKey,
        permissionCode,
        message: `Access denied for ${menuKey}:${permissionCode}.`,
      });
    }

    return res.status(200).json({
      success: true,
      allowed: true,
      userId: decoded.sub,
      menuKey,
      permissionCode,
    });
  } catch (err) {
    return next(err);
  }
}

/* -------------------------------------------------------------------------- */
/*                                    ROLES                                   */
/* -------------------------------------------------------------------------- */

export async function listRoles(_req, res, next) {
  try {
    const roles = await rbacRoleService.listRolesAdmin();
    return res.status(200).json({
      success: true,
      count: roles.length,
      data: roles,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createRole(req, res, next) {
  try {
    const created = await rbacRoleService.createRoleAdmin({
      ...(req.body || {}),
      actor: req.user,
    });
    return res.status(201).json({
      success: true,
      message: `Role "${created.name}" created successfully.`,
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateRole(req, res, next) {
  try {
    const updated = await rbacRoleService.updateRoleAdmin(
      req.params.roleId,
      req.body || {},
      req.user
    );
    return res.status(200).json({
      success: true,
      message: `Role "${updated.name}" updated successfully.`,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteRole(req, res, next) {
  try {
    const result = await rbacRoleService.deleteRoleAdmin(
      req.params.roleId,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: 'Role deleted successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

/* -------------------------------------------------------------------------- */
/*                             PERMISSION ACTIONS                             */
/* -------------------------------------------------------------------------- */

export async function listPermissionActions(_req, res, next) {
  try {
    const actions = await rbacRoleService.listPermissionActionsAdmin();
    return res.status(200).json({
      success: true,
      count: actions.length,
      data: actions,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createPermissionAction(req, res, next) {
  try {
    const created = await rbacRoleService.createPermissionActionAdmin({
      ...(req.body || {}),
      actor: req.user,
    });
    return res.status(201).json({
      success: true,
      message: `Permission action "${created.permissionCode}" created successfully.`,
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

/* -------------------------------------------------------------------------- */
/*                                   MENUS                                    */
/* -------------------------------------------------------------------------- */

export async function listMenus(_req, res, next) {
  try {
    const menus = await rbacMenuService.listMenusAdmin();
    return res.status(200).json({
      success: true,
      count: menus.length,
      data: menus,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createMenu(req, res, next) {
  try {
    const created = await rbacMenuService.createMenuAdmin(
      req.body || {},
      req.user
    );
    return res.status(201).json({
      success: true,
      message: `Menu "${created.name}" created successfully.`,
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMenu(req, res, next) {
  try {
    const updated = await rbacMenuService.updateMenuAdmin(
      req.params.menuId,
      req.body || {},
      req.user
    );
    return res.status(200).json({
      success: true,
      message: `Menu "${updated.name}" updated successfully.`,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deactivateMenu(req, res, next) {
  try {
    const updated = await rbacMenuService.deactivateMenuAdmin(
      req.params.menuId,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: `Menu "${updated.name}" deactivated successfully.`,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMenu(req, res, next) {
  try {
    const result = await rbacMenuService.deleteMenuAdmin(
      req.params.menuId,
      req.user
    );
    return res.status(200).json({
      success: true,
      message:
        result.promotedCount > 0
          ? `Menu "${result.menu.name}" deleted and ${result.promotedCount} submenu(s) moved up.`
          : `Menu "${result.menu.name}" deleted successfully.`,
      promotedCount: result.promotedCount,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

/* -------------------------------------------------------------------------- */
/*                           ROLE PERMISSION MATRIX                           */
/* -------------------------------------------------------------------------- */

export async function getRolePermissions(req, res, next) {
  try {
    const result = await rbacMatrixService.getRolePermissionsMatrixAdmin(
      req.params.roleId
    );
    return res.status(200).json({
      success: true,
      role: result.role,
      count: result.items.length,
      data: result.items,
      matrix: result.matrix,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateRolePermissions(req, res, next) {
  try {
    const result = await rbacMatrixService.replaceRolePermissionsAdmin(
      req.params.roleId,
      req.body || {},
      req.user
    );
    return res.status(200).json({
      success: true,
      message: `Updated permissions for role "${result.role.name}".`,
      role: result.role,
      count: result.items.length,
      data: result.items,
      matrix: result.matrix,
    });
  } catch (err) {
    return next(err);
  }
}

/* -------------------------------------------------------------------------- */
/*                       USERS, ASSIGNMENTS & OVERRIDES                       */
/* -------------------------------------------------------------------------- */

export async function listUsers(_req, res, next) {
  try {
    const users = await rbacUserService.listUsersWithRolesAdmin();
    return res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, email, password, roleIds } = req.body || {};
    const validationError = validateCredentials({ name, email, password });
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const created = await rbacUserService.createUserWithRolesAdmin(
      { name, email, password, roleIds },
      req.user
    );
    return res.status(201).json({
      success: true,
      message: `Created user account for ${created.email}.`,
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

export async function assignUserRoles(req, res, next) {
  try {
    const updated = await rbacUserService.assignUserRolesAdmin(
      req.params.userId,
      req.body?.roleIds,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: `Updated role assignments for ${updated.email}.`,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const updated = await rbacUserService.updateUserStatusAdmin(
      req.params.userId,
      req.body?.status,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: `Updated status for ${updated.email} to ${updated.status}.`,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getUserOverrides(req, res, next) {
  try {
    const result = await rbacUserService.getUserOverridesAdmin(
      req.params.userId
    );
    return res.status(200).json({
      success: true,
      user: result.user,
      count: result.overrides.length,
      data: result.overrides,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserOverrides(req, res, next) {
  try {
    const result = await rbacUserService.replaceUserOverridesAdmin(
      req.params.userId,
      req.body?.overrides,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: `Updated overrides for ${result.user.email}.`,
      user: result.user,
      count: result.overrides.length,
      data: result.overrides,
    });
  } catch (err) {
    return next(err);
  }
}

/* -------------------------------------------------------------------------- */
/*                                 AUDIT LOGS                                 */
/* -------------------------------------------------------------------------- */

export async function listAuditLogs(req, res, next) {
  try {
    const { entityKey, actorUserId, limit } = req.query;
    const logs = await rbacService.listAuditLogs({
      entityKey: entityKey ? String(entityKey) : null,
      actorUserId: actorUserId ? String(actorUserId) : null,
      limit,
    });
    return res.status(200).json({
      success: true,
      count: logs.length,
      data: logs,
    });
  } catch (err) {
    return next(err);
  }
}
