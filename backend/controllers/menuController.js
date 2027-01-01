import * as menuService from '../services/menuService.js';

const UPDATABLE_FIELDS = ['label', 'path', 'icon', 'order', 'isActive', 'parentId'];

function isValidNumber(value) {
  if (typeof value === 'boolean' || value === null) return false;
  if (typeof value === 'string' && value.trim() === '') return false;
  return Number.isFinite(Number(value));
}

function validateMenuPayload(body, { isUpdate = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object.';
  }

  if (!isUpdate) {
    if (typeof body.label !== 'string' || body.label.trim().length === 0) {
      return 'Field "label" is required and must be a non-empty string.';
    }
    if (typeof body.path !== 'string' || body.path.trim().length === 0) {
      return 'Field "path" is required and must be a non-empty string.';
    }
  } else {
    const hasAtLeastOneField = UPDATABLE_FIELDS.some(
      (field) => body[field] !== undefined
    );
    if (!hasAtLeastOneField) {
      return `Provide at least one field to update: ${UPDATABLE_FIELDS.join(', ')}.`;
    }
    if (
      body.label !== undefined &&
      (typeof body.label !== 'string' || body.label.trim().length === 0)
    ) {
      return 'Field "label" must be a non-empty string.';
    }
    if (
      body.path !== undefined &&
      (typeof body.path !== 'string' || body.path.trim().length === 0)
    ) {
      return 'Field "path" must be a non-empty string.';
    }
  }

  if (body.icon !== undefined && typeof body.icon !== 'string') {
    return 'Field "icon" must be a string.';
  }
  if (body.order !== undefined && !isValidNumber(body.order)) {
    return 'Field "order" must be a valid number.';
  }
  if (body.isActive !== undefined && typeof body.isActive !== 'boolean') {
    return 'Field "isActive" must be a boolean (true or false).';
  }
  if (
    body.parentId !== undefined &&
    body.parentId !== null &&
    typeof body.parentId !== 'string'
  ) {
    return 'Field "parentId" must be a string or null.';
  }

  return null;
}

/** Portal ownership is strictly derived from the authenticated user's JWT role. */
function getPortalFromRequest(req) {
  return menuService.normalizePortal(req.user?.role);
}

export async function listMenus(req, res, next) {
  try {
    const activeOnly = req.query.activeOnly === 'true';

    if (!req.user) {
      if (!activeOnly) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required. Please login first.',
        });
      }
      const storefrontMenus = await menuService.getAllMenus({
        activeOnly: true,
        portal: 'user',
      });
      return res.status(200).json({
        success: true,
        portal: 'user',
        count: storefrontMenus.length,
        data: storefrontMenus,
      });
    }

    const portal = getPortalFromRequest(req);
    const menus = await menuService.getAllMenus({ activeOnly, portal });
    return res.status(200).json({
      success: true,
      portal,
      count: menus.length,
      data: menus,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMenu(req, res, next) {
  try {
    const portal = getPortalFromRequest(req);
    const menu = await menuService.getMenuById(req.params.id, portal);
    if (!menu) {
      return res.status(404).json({
        success: false,
        message: `Menu item with id "${req.params.id}" was not found.`,
      });
    }
    return res.status(200).json({
      success: true,
      portal,
      data: menu,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createMenu(req, res, next) {
  try {
    const portal = getPortalFromRequest(req);
    const validationError = validateMenuPayload(req.body, { isUpdate: false });
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const created = await menuService.createMenu(req.body, portal);
    return res.status(201).json({
      success: true,
      portal,
      message: 'Menu item created successfully.',
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMenu(req, res, next) {
  try {
    const portal = getPortalFromRequest(req);
    const validationError = validateMenuPayload(req.body, { isUpdate: true });
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const updated = await menuService.updateMenu(req.params.id, req.body, portal);
    return res.status(200).json({
      success: true,
      portal,
      message: 'Menu item updated successfully.',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMenu(req, res, next) {
  try {
    const portal = getPortalFromRequest(req);
    const { deleted, promotedCount } = await menuService.deleteMenu(
      req.params.id,
      portal
    );
    return res.status(200).json({
      success: true,
      portal,
      message:
        promotedCount > 0
          ? `Menu item deleted and ${promotedCount} submenu(s) moved to top level.`
          : 'Menu item deleted successfully.',
      promotedCount,
      data: deleted,
    });
  } catch (err) {
    return next(err);
  }
}
