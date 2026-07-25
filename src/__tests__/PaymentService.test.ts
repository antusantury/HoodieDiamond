import PaymentService from '../services/PaymentService';
import User from '../models/User';
import PaymentMethod from '../models/PaymentMethod';
import TransactionHistory from '../models/TransactionHistory';

describe('PaymentService', () => {
  let paymentService: PaymentService;

  beforeEach(() => {
    paymentService = new PaymentService();
  });

  describe('processDeposit', () => {
    it('should process a valid deposit', async () => {
      // Mock user and payment method
      const mockUser = {
        _id: 'user123',
        kyc_status: 'approved',
        balance: 1000,
        save: jest.fn()
      };

      const mockPaymentMethod = {
        _id: 'payment123',
        user_id: 'user123',
        type: 'stripe'
      };

      // Mock database calls
      (User.findById as jest.Mock) = jest.fn().mockResolvedValue(mockUser);
      (PaymentMethod.findById as jest.Mock) = jest.fn().mockResolvedValue(mockPaymentMethod);
      (TransactionHistory.create as jest.Mock) = jest.fn().mockResolvedValue({ _id: 'tx123' });

      const result = await paymentService.processDeposit({
        userId: 'user123',
        amount: 100,
        currency: 'usd',
        paymentMethodId: 'payment123'
      });

      expect(result.success).toBe(true);
      expect(mockUser.balance).toBe(1100);
      expect(mockUser.save).toHaveBeenCalled();
    });

    it('should reject deposit without KYC approval', async () => {
      const mockUser = {
        _id: 'user123',
        kyc_status: 'pending',
        balance: 1000
      };

      (User.findById as jest.Mock) = jest.fn().mockResolvedValue(mockUser);

      const result = await paymentService.processDeposit({
        userId: 'user123',
        amount: 100,
        currency: 'usd',
        paymentMethodId: 'payment123'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('KYC verification required');
    });
  });

  describe('processWithdrawal', () => {
    it('should process a valid withdrawal', async () => {
      const mockUser = {
        _id: 'user123',
        kyc_status: 'approved',
        balance: 1000,
        save: jest.fn()
      };

      const mockPaymentMethod = {
        _id: 'payment123',
        user_id: 'user123',
        type: 'stripe'
      };

      (User.findById as jest.Mock) = jest.fn().mockResolvedValue(mockUser);
      (PaymentMethod.findById as jest.Mock) = jest.fn().mockResolvedValue(mockPaymentMethod);
      (TransactionHistory.create as jest.Mock) = jest.fn().mockResolvedValue({ _id: 'tx123' });

      const result = await paymentService.processWithdrawal({
        userId: 'user123',
        amount: 100,
        currency: 'usd',
        paymentMethodId: 'payment123'
      });

      expect(result.success).toBe(true);
      expect(mockUser.balance).toBe(900);
      expect(mockUser.save).toHaveBeenCalled();
    });

    it('should reject withdrawal with insufficient balance', async () => {
      const mockUser = {
        _id: 'user123',
        kyc_status: 'approved',
        balance: 50
      };

      (User.findById as jest.Mock) = jest.fn().mockResolvedValue(mockUser);

      const result = await paymentService.processWithdrawal({
        userId: 'user123',
        amount: 100,
        currency: 'usd',
        paymentMethodId: 'payment123'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Insufficient balance');
    });
  });
});