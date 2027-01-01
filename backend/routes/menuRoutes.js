import { Router } from 'express';
import {
  createMenu,
  deleteMenu,
  getMenu,
  listMenus,
  updateMenu,
} from '../controllers/menuController.js';
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
} from '../middleware/authMiddleware.js';

const router = Router();

// Storefront reads active `user` menus when unauthenticated; authenticated roles read only their own portal.
router.get('/', optionalAuthenticate, listMenus);

// All single-item reads and mutations require an authenticated portal role.
router.use(authenticate, requireRole('user', 'admin', 'superadmin'));
router.get('/:id', getMenu);
router.post('/', createMenu);
router.put('/:id', updateMenu);
router.delete('/:id', deleteMenu);

export default router;
