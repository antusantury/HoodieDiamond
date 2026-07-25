import jwt from 'jsonwebtoken';
import { AuthenticatedSocket, SOCKET_EVENTS } from '../types/socket';
import { UserService } from '../services/UserService';

/**
 * Socket authentication middleware
 * Verifies JWT token and attaches user data to socket
 */
export const authenticateSocket = async (socket: AuthenticatedSocket, next: (err?: Error) => void) => {
  try {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

    if (!token) {
      return next(new Error('Authentication token required'));
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret') as any;

    // Get user data from database
    const user = await UserService.getUserByCredentials(decoded.userId);

    if (!user) {
      return next(new Error('User not found'));
    }

    // Attach user data to socket
    socket.userId = user._id.toString();
    socket.username = user.username;
    socket.balance = user.balance;

    // Join user-specific room for targeted broadcasts
    socket.join(`user:${socket.userId}`);

    next();
  } catch (error) {
    console.error('Socket authentication error:', error);
    next(new Error('Invalid authentication token'));
  }
};

/**
 * Optional socket authentication (for public events)
 */
export const optionalSocketAuth = async (socket: AuthenticatedSocket, next: (err?: Error) => void) => {
  try {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret') as any;

        const user = await UserService.getUserByCredentials(decoded.userId);

        if (user) {
          socket.userId = user._id.toString();
          socket.username = user.username;
          socket.balance = user.balance;
          socket.join(`user:${socket.userId}`);
        }
      } catch (authError) {
        // Ignore auth errors for optional auth
        console.log('Optional auth failed, proceeding as anonymous');
      }
    }

    next();
  } catch (error) {
    console.error('Optional socket auth error:', error);
    next();
  }
};

/**
 * Admin socket authentication middleware
 */
export const requireSocketAdmin = async (socket: AuthenticatedSocket, next: (err?: Error) => void) => {
  try {
    if (!socket.userId) {
      return next(new Error('Authentication required'));
    }

    const user = await UserService.getUserProfile(socket.userId);

    if (!user || user.role !== 'admin') {
      return next(new Error('Admin access required'));
    }

    next();
  } catch (error) {
    console.error('Socket admin auth error:', error);
    next(new Error('Authorization check failed'));
  }
};

/**
 * Validate socket user balance
 */
export const validateSocketBalance = (betAmount: number, socket: AuthenticatedSocket): boolean => {
  if (!socket.balance) {
    socket.emit(SOCKET_EVENTS.ERROR, {
      code: 'INSUFFICIENT_BALANCE',
      message: 'User balance not available'
    });
    return false;
  }

  if (socket.balance < betAmount) {
    socket.emit(SOCKET_EVENTS.ERROR, {
      code: 'INSUFFICIENT_BALANCE',
      message: 'Insufficient balance for this action'
    });
    return false;
  }

  return true;
};

/**
 * Update socket user balance
 */
export const updateSocketBalance = async (socket: AuthenticatedSocket): Promise<void> => {
  if (!socket.userId) return;

  try {
    const user = await UserService.getUserProfile(socket.userId);

    if (user) {
      socket.balance = user.balance;
    }
  } catch (error) {
    console.error('Failed to update socket balance:', error);
  }
};