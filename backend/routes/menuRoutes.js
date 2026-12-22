import { Router } from 'express';
import {
  createMenu,
  deleteMenu,
  getMenu,
  listMenus,
  updateMenu,
} from '../controllers/menuController.js';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

// Public read endpoints so the User Portal Header loads active menus immediately.
router.get('/', listMenus);
router.get('/:id', getMenu);

// Admin & Super Admin only mutations.
router.post('/', authenticate, requireRole('admin', 'superadmin'), createMenu);
router.put('/:id', authenticate, requireRole('admin', 'superadmin'), updateMenu);
router.delete(
  '/:id',
  authenticate,
  requireRole('admin', 'superadmin'),
  deleteMenu
);

export default router;
