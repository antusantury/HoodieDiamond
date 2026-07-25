import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserService } from '../services/UserService';
import { Logger } from '../utils/logger';

const logger = Logger.getInstance();

export class UserController {
  /**
   * Register a new user
   */
  static async register(req: Request, res: Response) {
    try {
      const { username, email, password } = req.body;

      // Validate input
      if (!username || !email || !password) {
        return res.status(400).json({
          error: 'Username, email, and password are required'
        });
      }

      // Check if user already exists
      const userExists = await UserService.userExists(email) ||
                        await UserService.userExists(username);
      if (userExists) {
        return res.status(409).json({
          error: 'User with this email or username already exists'
        });
      }

      // Create user
      const user = await UserService.createUser({
        username,
        email,
        password
      });

      // Generate JWT token
      const token = jwt.sign(
        {
          userId: user._id,
          balance: user.balance
        },
        process.env.JWT_SECRET || 'default-secret',
        { expiresIn: '24h' }
      );

      logger.logSystemEvent('info', 'UserController', `New user registered: ${username}`);

      res.status(201).json({
        message: 'User registered successfully',
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          balance: user.balance,
          createdAt: user.createdAt
        },
        token
      });
    } catch (error) {
      logger.logSystemEvent('error', 'UserController', 'Error registering user', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Login user
   */
  static async login(req: Request, res: Response) {
    try {
      const { identifier, password } = req.body; // identifier can be email or username

      if (!identifier || !password) {
        return res.status(400).json({
          error: 'Identifier and password are required'
        });
      }

      // Get user by credentials
      const user = await UserService.getUserByCredentials(identifier);
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Check password
      const userDoc = user as any; // Cast to access mongoose methods
      const isValidPassword = await userDoc.comparePassword(password);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Update last login
      await UserService.updateLastLogin(user._id.toString());

      // Generate JWT token
      const token = jwt.sign(
        {
          userId: user._id,
          balance: user.balance
        },
        process.env.JWT_SECRET || 'default-secret',
        { expiresIn: '24h' }
      );

      logger.logSystemEvent('info', 'UserController', `User logged in: ${user.username}`);

      res.json({
        message: 'Login successful',
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          balance: user.balance,
          lastLogin: user.lastLogin
        },
        token
      });
    } catch (error) {
      logger.logSystemEvent('error', 'UserController', 'Error logging in user', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get user profile
   */
  static async getProfile(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const profile = await UserService.getUserProfile(req.user.id);
      if (!profile) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({ profile });
    } catch (error) {
      logger.logSystemEvent('error', 'UserController', 'Error getting user profile', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Update user balance
   */
  static async updateBalance(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { amount, type, description, reference_id, reference_type } = req.body;

      if (!amount || !type || !description) {
        return res.status(400).json({
          error: 'Amount, type, and description are required'
        });
      }

      if (type !== 'add' && type !== 'subtract') {
        return res.status(400).json({
          error: 'Type must be either "add" or "subtract"'
        });
      }

      const result = await UserService.updateBalance(
        req.user.id,
        {
          amount: parseFloat(amount),
          type,
          description,
          reference_id,
          reference_type
        },
        req.ip || 'unknown',
        req.get('User-Agent') || 'unknown'
      );

      res.json({
        message: 'Balance updated successfully',
        newBalance: result.newBalance,
        transactionId: result.transactionId
      });
    } catch (error: any) {
      logger.logSystemEvent('error', 'UserController', 'Error updating balance', error);
      if (error.message === 'Insufficient balance') {
        return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get transaction history
   */
  static async getTransactionHistory(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const transactions = await UserService.getTransactionHistory(
        req.user.id,
        limit,
        offset
      );

      res.json({ transactions });
    } catch (error) {
      logger.logSystemEvent('error', 'UserController', 'Error getting transaction history', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Update user statistics
   */
  static async updateStatistics(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { statistics } = req.body;

      if (!statistics || typeof statistics !== 'object') {
        return res.status(400).json({
          error: 'Statistics object is required'
        });
      }

      await UserService.updateStatistics(req.user.id, statistics);

      res.json({ message: 'Statistics updated successfully' });
    } catch (error) {
      logger.logSystemEvent('error', 'UserController', 'Error updating statistics', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}