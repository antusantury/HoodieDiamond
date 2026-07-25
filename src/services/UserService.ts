import User, { IUser } from '../models/User';
import TransactionHistory, { ITransactionHistory } from '../models/TransactionHistory';
import { UserProfile, BalanceUpdateRequest } from '../types';
import { Logger } from '../utils/logger';

const logger = Logger.getInstance();

export class UserService {
  static getInstance(): UserService {
    return new UserService();
  }
  /**
   * Get user profile by ID
   */
  static async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const user = await User.findById(userId).select('-password');
      if (!user) return null;

      return {
        _id: user._id.toString(),
        username: user.username,
        email: user.email,
        balance: user.balance,
        statistics: user.statistics,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin,
        isActive: user.isActive,
        role: user.role
      };
    } catch (error) {
      logger.logSystemEvent('error', 'UserService', 'Error getting user profile', error);
      throw new Error('Failed to get user profile');
    }
  }

  /**
   * Update user balance with transaction logging
   */
  static async updateBalance(
    userId: string,
    updateRequest: BalanceUpdateRequest,
    ipAddress: string,
    userAgent: string
  ): Promise<{ success: boolean; newBalance: number; transactionId: string }> {
    const session = await User.startSession();
    session.startTransaction();

    try {
      const user = await User.findById(userId).session(session);
      if (!user) {
        throw new Error('User not found');
      }

      const balanceBefore = user.balance;
      let newBalance: number;

      if (updateRequest.type === 'add') {
        newBalance = balanceBefore + updateRequest.amount;
      } else {
        if (balanceBefore < updateRequest.amount) {
          throw new Error('Insufficient balance');
        }
        newBalance = balanceBefore - updateRequest.amount;
      }

      // Update user balance
      user.balance = newBalance;
      await user.save({ session });

      // Create transaction record
      const transaction = new TransactionHistory({
        user_id: userId,
        type: updateRequest.type === 'add' ? 'deposit' : 'withdrawal',
        amount: updateRequest.amount,
        balance_before: balanceBefore,
        balance_after: newBalance,
        description: updateRequest.description,
        reference_id: updateRequest.reference_id,
        reference_type: updateRequest.reference_type as any,
        ip_address: ipAddress,
        user_agent: userAgent
      });

      await transaction.save({ session });

      await session.commitTransaction();

      return {
        success: true,
        newBalance,
        transactionId: transaction._id.toString()
      };
    } catch (error) {
      await session.abortTransaction();
      logger.logSystemEvent('error', 'UserService', 'Error updating balance', error);
      throw error;
    } finally {
      session.endSession();
    }
  }

  /**
   * Update user statistics
   */
  static async updateStatistics(
    userId: string,
    stats: Partial<IUser['statistics']>
  ): Promise<void> {
    try {
      await User.findByIdAndUpdate(userId, {
        $set: {
          'statistics': stats,
          lastLogin: new Date()
        }
      });
    } catch (error) {
      logger.logSystemEvent('error', 'UserService', 'Error updating user statistics', error);
      throw new Error('Failed to update user statistics');
    }
  }

  /**
   * Get transaction history for user
   */
  static async getTransactionHistory(
    userId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<ITransactionHistory[]> {
    try {
      return await TransactionHistory.find({ user_id: userId })
        .sort({ created_at: -1 })
        .limit(limit)
        .skip(offset)
        .populate('user_id', 'username');
    } catch (error) {
      logger.logSystemEvent('error', 'UserService', 'Error getting transaction history', error);
      throw new Error('Failed to get transaction history');
    }
  }

  /**
   * Update last login time
   */
  static async updateLastLogin(userId: string): Promise<void> {
    try {
      await User.findByIdAndUpdate(userId, { lastLogin: new Date() });
    } catch (error) {
      logger.logSystemEvent('error', 'UserService', 'Error updating last login', error);
      throw new Error('Failed to update last login');
    }
  }

  /**
   * Get user by username or email for authentication
   */
  static async getUserByCredentials(identifier: string): Promise<IUser | null> {
    try {
      return await User.findOne({
        $or: [
          { email: identifier },
          { username: identifier }
        ]
      });
    } catch (error) {
      logger.logSystemEvent('error', 'UserService', 'Error getting user by credentials', error);
      throw new Error('Failed to get user');
    }
  }

  /**
   * Create new user
   */
  static async createUser(userData: {
    username: string;
    email: string;
    password: string;
    balance?: number;
  }): Promise<IUser> {
    try {
      const user = new User({
        username: userData.username,
        email: userData.email,
        password: userData.password,
        balance: userData.balance || 1000,
        statistics: {
          totalGamesPlayed: 0,
          totalWins: 0,
          totalLosses: 0,
          totalSpent: 0,
          totalEarned: 0,
          winRate: 0,
          favoriteGameMode: '',
          lastGamePlayed: null
        }
      });

      return await user.save();
    } catch (error) {
      logger.logSystemEvent('error', 'UserService', 'Error creating user', error);
      throw new Error('Failed to create user');
    }
  }

  /**
   * Check if user exists by username or email
   */
  static async userExists(identifier: string): Promise<boolean> {
    try {
      const user = await User.findOne({
        $or: [
          { email: identifier },
          { username: identifier }
        ]
      });
      return !!user;
    } catch (error) {
      logger.logSystemEvent('error', 'UserService', 'Error checking user existence', error);
      return false;
    }
  }
}