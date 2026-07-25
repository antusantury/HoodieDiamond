import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// Extend Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        balance: number;
      };
    }
  }
}

// Mock authentication middleware (replace with real auth system)
export const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret') as any;

    req.user = {
      id: decoded.userId,
      balance: decoded.balance || 0
    };

    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

// Optional authentication (for public endpoints)
export const optionalAuth = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret') as any;
      req.user = {
        id: decoded.userId,
        balance: decoded.balance || 0
      };
    } catch (error) {
      // Ignore invalid tokens for optional auth
    }
  }

  next();
};

// Admin authentication middleware
export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    // Import User model dynamically to avoid circular dependencies
    const User = (await import('../models/User')).default;

    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    next();
  } catch (error) {
    return res.status(500).json({ error: 'Authorization check failed' });
  }
};

// Validate user balance middleware
export const validateBalance = (req: Request, res: Response, next: NextFunction) => {
  const betAmount = parseFloat(req.body.betAmount || req.body.amount || 0);

  if (isNaN(betAmount) || betAmount <= 0) {
    return res.status(400).json({ error: 'Invalid bet amount' });
  }

  if (!req.user) {
    return res.status(401).json({ error: 'User authentication required' });
  }

  if (req.user.balance < betAmount) {
    return res.status(400).json({ error: 'Insufficient balance' });
  }

  next();
};