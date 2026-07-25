import { Router } from 'express';
import { InventoryController } from '../controllers/InventoryController';
import { authenticateToken, requireAdmin } from '../middleware/auth';
import { apiLimiter } from '../middleware/rateLimiter';

const router = Router();

// All inventory routes require authentication
router.use(authenticateToken);

// Get user's complete inventory
router.get('/', InventoryController.getInventory);

// Get inventory summary
router.get('/summary', InventoryController.getInventorySummary);

// Get items by category
router.get('/category/:category', InventoryController.getItemsByCategory);

// Get items by rarity
router.get('/rarity/:rarity', InventoryController.getItemsByRarity);

// Check item availability
router.get('/check', InventoryController.checkItemAvailability);

// Get item count
router.get('/count/:itemId', InventoryController.getItemCount);

// Transfer item to another user
router.post('/transfer', apiLimiter, InventoryController.transferItem);

// Admin routes (require admin role)
router.use(requireAdmin);

// Add item to inventory (admin function)
router.post('/add', InventoryController.addItem);

// Remove item from inventory (admin function)
router.post('/remove', InventoryController.removeItem);

export default router;