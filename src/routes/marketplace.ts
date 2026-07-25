import { Router } from 'express';
import MarketplaceController from '../controllers/MarketplaceController';
import { authenticateToken } from '../middleware/auth';
import { apiLimiter } from '../middleware/rateLimiter';
import {
  validateMarketplaceTransaction,
  sanitizeRequestData
} from '../middleware/compliance';

const router = Router();
const marketplaceController = new MarketplaceController();

// Apply authentication, rate limiting, and compliance checks to all marketplace routes
router.use(authenticateToken);
router.use(apiLimiter);
router.use(sanitizeRequestData);
router.use(validateMarketplaceTransaction);

// Listing management
router.post('/listings', (req, res) => marketplaceController.createListing(req, res));
router.post('/listings/purchase', (req, res) => marketplaceController.purchaseListing(req, res));
router.post('/listings/cancel', (req, res) => marketplaceController.cancelListing(req, res));

// Listing queries
router.get('/listings', (req, res) => marketplaceController.getListings(req, res));
router.get('/listings/user/:userId', (req, res) => marketplaceController.getUserListings(req, res));
router.get('/listings/:listingId', (req, res) => marketplaceController.getListingDetails(req, res));

// Market statistics
router.get('/stats', (req, res) => marketplaceController.getMarketStats(req, res));

export default router;