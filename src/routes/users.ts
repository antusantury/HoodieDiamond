import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { authenticateToken, requireAdmin } from '../middleware/auth';
import { apiLimiter } from '../middleware/rateLimiter';

const router = Router();

// Public routes (no authentication required)
router.post('/register', apiLimiter, UserController.register);
router.post('/login', apiLimiter, UserController.login);

// Protected routes (authentication required)
router.use(authenticateToken); // All routes below require authentication

// User profile routes
router.get('/profile', UserController.getProfile);
router.put('/statistics', UserController.updateStatistics);

// Balance management routes
router.post('/balance', UserController.updateBalance);
router.get('/transactions', UserController.getTransactionHistory);

// Admin routes (require admin role)
router.use(requireAdmin); // All routes below require admin role

// Admin balance management (for testing/admin purposes)
router.post('/admin/balance', UserController.updateBalance);

export default router;