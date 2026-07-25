import { Request, Response } from 'express';
import PaymentService from '../services/PaymentService';
import { Logger } from '../utils/logger';

export class PaymentController {
  private paymentService: PaymentService;
  private logger: Logger;

  constructor() {
    this.paymentService = new PaymentService();
    this.logger = Logger.getInstance();
  }

  async createDepositIntent(req: Request, res: Response) {
    try {
      const { userId, amount, currency, paymentMethodId, description } = req.body;

      if (!userId || !amount || !currency || !paymentMethodId) {
        return res.status(400).json({
          error: 'Missing required fields: userId, amount, currency, paymentMethodId'
        });
      }

      // Validate amount
      if (amount <= 0) {
        return res.status(400).json({ error: 'Amount must be positive' });
      }

      const result = await this.paymentService.processDeposit({
        userId,
        amount,
        currency,
        paymentMethodId,
        description
      });

      if (result.success) {
        res.json({
          success: true,
          transactionId: result.transactionId,
          externalId: result.externalId
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'PaymentController', 'Create deposit intent error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async createWithdrawalIntent(req: Request, res: Response) {
    try {
      const { userId, amount, currency, paymentMethodId, description } = req.body;

      if (!userId || !amount || !currency || !paymentMethodId) {
        return res.status(400).json({
          error: 'Missing required fields: userId, amount, currency, paymentMethodId'
        });
      }

      // Validate amount
      if (amount <= 0) {
        return res.status(400).json({ error: 'Amount must be positive' });
      }

      const result = await this.paymentService.processWithdrawal({
        userId,
        amount,
        currency,
        paymentMethodId,
        description
      });

      if (result.success) {
        res.json({
          success: true,
          transactionId: result.transactionId,
          externalId: result.externalId
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'PaymentController', 'Create withdrawal intent error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getPaymentMethods(req: Request, res: Response) {
    try {
      const { userId } = req.params;

      if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      // This would need to be implemented in PaymentService
      // For now, return placeholder
      res.json({
        paymentMethods: []
      });
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'PaymentController', 'Get payment methods error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async addPaymentMethod(req: Request, res: Response) {
    try {
      const { userId, type, providerPaymentId, details } = req.body;

      if (!userId || !type || !providerPaymentId) {
        return res.status(400).json({
          error: 'Missing required fields: userId, type, providerPaymentId'
        });
      }

      // This would need to be implemented in PaymentService
      // For now, return placeholder
      res.json({
        success: true,
        paymentMethod: {}
      });
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'PaymentController', 'Add payment method error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async removePaymentMethod(req: Request, res: Response) {
    try {
      const { paymentMethodId } = req.params;

      if (!paymentMethodId) {
        return res.status(400).json({ error: 'Payment method ID is required' });
      }

      // This would need to be implemented in PaymentService
      // For now, return placeholder
      res.json({
        success: true
      });
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'PaymentController', 'Remove payment method error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getTransactionHistory(req: Request, res: Response) {
    try {
      const { userId } = req.params;
      const { page = 1, limit = 20, type } = req.query;

      if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      // This would need to be implemented in PaymentService
      // For now, return placeholder
      res.json({
        transactions: [],
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: 0
        }
      });
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'PaymentController', 'Get transaction history error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

export default PaymentController;