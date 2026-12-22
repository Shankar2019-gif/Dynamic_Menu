import { Router } from 'express';
import {
  createPrivilegedUser,
  getCurrentUser,
  listUsers,
  login,
  register,
} from '../controllers/authController.js';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticate, getCurrentUser);
router.get('/users', authenticate, requireRole('superadmin'), listUsers);
router.post(
  '/users',
  authenticate,
  requireRole('superadmin'),
  createPrivilegedUser
);

export default router;
