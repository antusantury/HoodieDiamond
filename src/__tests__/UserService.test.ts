import { UserService } from '../services/UserService';
import User from '../models/User';
import TransactionHistory from '../models/TransactionHistory';
import { BalanceUpdateRequest } from '../types';

describe('UserService', () => {
  beforeEach(async () => {
    // Clear collections
    await User.deleteMany({});
    await TransactionHistory.deleteMany({});
  });

  describe('getUserProfile', () => {
    it('should return user profile without password', async () => {
      const user = new User({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        balance: 1000
      });
      await user.save();

      const profile = await UserService.getUserProfile(user._id.toString());

      expect(profile).toBeDefined();
      expect(profile?.username).toBe('testuser');
      expect(profile?.email).toBe('test@example.com');
      expect(profile?.balance).toBe(1000);
      expect(profile).not.toHaveProperty('password');
    });

    it('should return null for non-existent user', async () => {
      const profile = await UserService.getUserProfile('nonexistentid');
      expect(profile).toBeNull();
    });
  });

  describe('updateBalance', () => {
    it('should add balance and create transaction record', async () => {
      const user = new User({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        balance: 1000
      });
      await user.save();

      const updateRequest: BalanceUpdateRequest = {
        amount: 500,
        type: 'add',
        description: 'Test deposit',
        reference_type: 'admin'
      };

      const result = await UserService.updateBalance(
        user._id.toString(),
        updateRequest,
        '127.0.0.1',
        'test-agent'
      );

      expect(result.success).toBe(true);
      expect(result.newBalance).toBe(1500);
      expect(result.transactionId).toBeDefined();

      // Check user balance updated
      const updatedUser = await User.findById(user._id);
      expect(updatedUser?.balance).toBe(1500);

      // Check transaction created
      const transaction = await TransactionHistory.findById(result.transactionId);
      expect(transaction).toBeDefined();
      expect(transaction?.type).toBe('deposit');
      expect(transaction?.amount).toBe(500);
      expect(transaction?.balance_before).toBe(1000);
      expect(transaction?.balance_after).toBe(1500);
    });

    it('should subtract balance and create transaction record', async () => {
      const user = new User({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        balance: 1000
      });
      await user.save();

      const updateRequest: BalanceUpdateRequest = {
        amount: 300,
        type: 'subtract',
        description: 'Test withdrawal',
        reference_type: 'admin'
      };

      const result = await UserService.updateBalance(
        user._id.toString(),
        updateRequest,
        '127.0.0.1',
        'test-agent'
      );

      expect(result.success).toBe(true);
      expect(result.newBalance).toBe(700);

      // Check transaction created
      const transaction = await TransactionHistory.findById(result.transactionId);
      expect(transaction?.type).toBe('withdrawal');
      expect(transaction?.amount).toBe(300);
    });

    it('should reject insufficient balance', async () => {
      const user = new User({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        balance: 100
      });
      await user.save();

      const updateRequest: BalanceUpdateRequest = {
        amount: 200,
        type: 'subtract',
        description: 'Test withdrawal'
      };

      await expect(UserService.updateBalance(
        user._id.toString(),
        updateRequest,
        '127.0.0.1',
        'test-agent'
      )).rejects.toThrow('Insufficient balance');
    });
  });

  describe('getTransactionHistory', () => {
    it('should return paginated transaction history', async () => {
      const user = new User({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        balance: 1000
      });
      await user.save();

      // Create multiple transactions
      const transactions = [];
      for (let i = 0; i < 5; i++) {
        transactions.push({
          user_id: user._id,
          type: 'deposit',
          amount: 100,
          balance_before: 900 + i * 100,
          balance_after: 1000 + i * 100,
          description: `Transaction ${i + 1}`,
          ip_address: '127.0.0.1',
          user_agent: 'test-agent'
        });
      }

      await TransactionHistory.insertMany(transactions);

      const history = await UserService.getTransactionHistory(user._id.toString(), 3, 0);

      expect(history).toHaveLength(3);
      expect(history[0].description).toBe('Transaction 5'); // Most recent first
    });
  });

  describe('createUser', () => {
    it('should create a new user with hashed password', async () => {
      const userData = {
        username: 'newuser',
        email: 'new@example.com',
        password: 'password123'
      };

      const user = await UserService.createUser(userData);

      expect(user.username).toBe('newuser');
      expect(user.email).toBe('new@example.com');
      expect(user.balance).toBe(1000); // Default balance
      expect(user.password).not.toBe('password123'); // Should be hashed

      // Verify password can be compared
      const userDoc = user as any; // Cast to access mongoose methods
      const isValid = await userDoc.comparePassword('password123');
      expect(isValid).toBe(true);
    });
  });

  describe('userExists', () => {
    it('should return true for existing user', async () => {
      const user = new User({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      });
      await user.save();

      const exists = await UserService.userExists('testuser');
      expect(exists).toBe(true);

      const existsByEmail = await UserService.userExists('test@example.com');
      expect(existsByEmail).toBe(true);
    });

    it('should return false for non-existent user', async () => {
      const exists = await UserService.userExists('nonexistent');
      expect(exists).toBe(false);
    });
  });
});