import { Router } from 'express';
import PaymentController from '../controllers/PaymentController';
import { authenticateToken } from '../middleware/auth';
import { apiLimiter } from '../middleware/rateLimiter';
import {
  checkTransactionLimits,
  logFinancialTransaction,
  sanitizeRequestData,
  checkFinancialRateLimit
} from '../middleware/compliance';

const router = Router();
const paymentController = new PaymentController();

// Apply authentication, rate limiting, and compliance checks to all payment routes
router.use(authenticateToken);
router.use(apiLimiter);
router.use(sanitizeRequestData);
router.use(checkFinancialRateLimit);
router.use(checkTransactionLimits);
router.use(logFinancialTransaction);

// Deposit routes
router.post('/deposit', (req, res) => paymentController.createDepositIntent(req, res));

// Withdrawal routes
router.post('/withdraw', (req, res) => paymentController.createWithdrawalIntent(req, res));

// Payment methods management
router.get('/methods/:userId', (req, res) => paymentController.getPaymentMethods(req, res));
router.post('/methods', (req, res) => paymentController.addPaymentMethod(req, res));
router.delete('/methods/:paymentMethodId', (req, res) => paymentController.removePaymentMethod(req, res));

// Transaction history
router.get('/history/:userId', (req, res) => paymentController.getTransactionHistory(req, res));

export default router;