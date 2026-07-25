import { Request, Response, NextFunction } from 'express';
import { Logger } from '../utils/logger';
import User from '../models/User';
import TransactionHistory from '../models/TransactionHistory';

export class ComplianceMiddleware {
  private logger: Logger;

  constructor() {
    this.logger = Logger.getInstance();
  }

  // Check transaction limits and compliance
  async checkTransactionLimits(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id || req.body.userId;
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Check KYC status for financial transactions
      if (user.kyc_status !== 'approved' && req.path.includes('/payments/')) {
        return res.status(403).json({
          error: 'KYC verification required for financial transactions'
        });
      }

      // Check transaction amount limits
      const amount = req.body.amount;
      if (amount) {
        if (req.path.includes('/deposit') && amount > user.payment_limits.daily_deposit) {
          return res.status(400).json({
            error: `Deposit amount exceeds daily limit of ${user.payment_limits.daily_deposit} TON`
          });
        }

        if (req.path.includes('/withdraw') && amount > user.payment_limits.daily_withdrawal) {
          return res.status(400).json({
            error: `Withdrawal amount exceeds daily limit of ${user.payment_limits.daily_withdrawal} TON`
          });
        }
      }

      // Check user risk score
      if (user.risk_score > 80) {
        this.logger.logSecurityEvent('warn', 'High risk transaction attempt', {
          userId,
          riskScore: user.risk_score,
          path: req.path
        });
        // Could implement additional verification steps here
      }

      next();
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'ComplianceMiddleware', 'Transaction limits check error', error);
      res.status(500).json({ error: 'Compliance check failed' });
    }
  }

  // Log all financial transactions for audit trail
  async logFinancialTransaction(req: Request, res: Response, next: NextFunction) {
    const originalJson = res.json;
    const originalSend = res.send;
    const logger = this.logger;

    const logTransaction = () => {
      // Log successful financial transactions
      if (res.statusCode >= 200 && res.statusCode < 300 && req.path.includes('/payments/')) {
        try {
          const userId = req.user?.id || req.body.userId;
          const transactionData = {
            userId,
            type: req.path.includes('/deposit') ? 'deposit' : 'withdrawal',
            amount: req.body.amount,
            timestamp: new Date(),
            ip: req.ip,
            userAgent: req.get('User-Agent')
          };

          logger.logSecurityEvent('info', 'Financial transaction completed', transactionData);
        } catch (error) {
          logger.logSystemEvent('error', 'ComplianceMiddleware', 'Failed to log financial transaction', error);
        }
      }
    };

    res.json = function(data) {
      logTransaction();
      return originalJson.call(this, data);
    };

    res.send = function(data) {
      logTransaction();
      return originalSend.call(this, data);
    };

    next();
  }

  // Validate marketplace transactions
  async validateMarketplaceTransaction(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id || req.body.buyerId || req.body.sellerId;
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Check if user is suspended or has compliance issues
      if (user.risk_score > 90) {
        return res.status(403).json({
          error: 'Account restricted due to compliance concerns'
        });
      }

      // Additional marketplace-specific validations can be added here
      const amount = req.body.pricePerUnit || req.body.quantity;
      if (amount && amount < 1) {
        return res.status(400).json({
          error: 'Minimum transaction amount is 1 TON'
        });
      }

      next();
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'ComplianceMiddleware', 'Marketplace validation error', error);
      res.status(500).json({ error: 'Validation failed' });
    }
  }

  // Data sanitization middleware
  sanitizeRequestData(req: Request, res: Response, next: NextFunction) {
    // Remove or mask sensitive data from request logs
    const sensitiveFields = ['password', 'cardNumber', 'cvv', 'pin', 'ssn'];

    const sanitizeObject = (obj: any): any => {
      if (typeof obj !== 'object' || obj === null) return obj;

      const sanitized = { ...obj };
      for (const field of sensitiveFields) {
        if (sanitized[field]) {
          sanitized[field] = '[REDACTED]';
        }
      }

      // Recursively sanitize nested objects
      for (const key in sanitized) {
        if (typeof sanitized[key] === 'object') {
          sanitized[key] = sanitizeObject(sanitized[key]);
        }
      }

      return sanitized;
    };

    // Store sanitized data for logging purposes
    (req as any).sanitizedBody = sanitizeObject(req.body);

    next();
  }

  // Rate limiting for financial operations
  async checkFinancialRateLimit(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id || req.body.userId;
      const operation = req.path.split('/').pop(); // deposit, withdraw, etc.

      // Count recent transactions
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const recentTransactions = await TransactionHistory.countDocuments({
        user_id: userId,
        created_at: { $gte: oneHourAgo },
        type: { $in: ['deposit', 'withdrawal', 'item_purchase', 'item_sale'] }
      });

      // Limit to 10 financial operations per hour
      if (recentTransactions >= 10) {
        return res.status(429).json({
          error: 'Too many financial operations. Please try again later.'
        });
      }

      next();
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'ComplianceMiddleware', 'Rate limit check error', error);
      next(); // Don't block on rate limit check errors
    }
  }
}

// Export middleware functions
export const checkTransactionLimits = new ComplianceMiddleware().checkTransactionLimits.bind(new ComplianceMiddleware());
export const logFinancialTransaction = new ComplianceMiddleware().logFinancialTransaction.bind(new ComplianceMiddleware());
export const validateMarketplaceTransaction = new ComplianceMiddleware().validateMarketplaceTransaction.bind(new ComplianceMiddleware());
export const sanitizeRequestData = new ComplianceMiddleware().sanitizeRequestData.bind(new ComplianceMiddleware());
export const checkFinancialRateLimit = new ComplianceMiddleware().checkFinancialRateLimit.bind(new ComplianceMiddleware());