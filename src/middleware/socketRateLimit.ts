import { AuthenticatedSocket, SOCKET_EVENTS, RateLimitEvent } from '../types/socket';

/**
 * Socket rate limiting middleware
 * Uses in-memory storage for simplicity, can be extended to use Redis
 */
class SocketRateLimiter {
  private requests = new Map<string, { count: number; resetTime: number; windowMs: number; maxRequests: number }>();

  constructor() {
    // Cleanup expired entries every minute
    setInterval(() => this.cleanup(), 60000);
  }

  check(key: string, maxRequests: number, windowMs: number): { allowed: boolean; remaining: number; resetTime: Date } {
    const now = Date.now();
    const record = this.requests.get(key);

    if (!record || now > record.resetTime) {
      // Create new window
      const resetTime = now + windowMs;
      this.requests.set(key, { count: 1, resetTime, windowMs, maxRequests });
      return { allowed: true, remaining: maxRequests - 1, resetTime: new Date(resetTime) };
    }

    if (record.count >= record.maxRequests) {
      return { allowed: false, remaining: 0, resetTime: new Date(record.resetTime) };
    }

    record.count++;
    return { allowed: true, remaining: record.maxRequests - record.count, resetTime: new Date(record.resetTime) };
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, record] of this.requests) {
      if (now > record.resetTime) {
        this.requests.delete(key);
      }
    }
  }
}

const socketLimiter = new SocketRateLimiter();

// Socket rate limiting middleware
export const socketRateLimit = (maxRequests: number, windowMs: number, eventName: string) => {
  return (socket: AuthenticatedSocket, next: (err?: Error) => void) => {
    const key = socket.userId || socket.handshake.address || 'anonymous';
    const result = socketLimiter.check(`${eventName}:${key}`, maxRequests, windowMs);

    if (!result.allowed) {
      const rateLimitEvent: RateLimitEvent = {
        action: eventName,
        limit: maxRequests,
        remaining: result.remaining,
        resetTime: result.resetTime
      };

      socket.emit(SOCKET_EVENTS.RATE_LIMIT, rateLimitEvent);
      return next(new Error(`Rate limit exceeded for ${eventName}`));
    }

    next();
  };
};

// Pre-configured rate limiters for different socket events

// Game actions: 10 per second per user
export const gameActionRateLimit = socketRateLimit(10, 1000, 'game_action');

// Chat messages: 5 per second per user
export const chatRateLimit = socketRateLimit(5, 1000, 'chat_message');

// Room operations: 2 per second per user
export const roomOperationRateLimit = socketRateLimit(2, 1000, 'room_operation');

// Presence updates: 1 per second per user
export const presenceRateLimit = socketRateLimit(1, 1000, 'presence_update');

// Admin actions: 20 per second per admin user
export const adminActionRateLimit = socketRateLimit(20, 1000, 'admin_action');

// Global events (non-user specific): 100 per second
export const globalEventRateLimit = (socket: AuthenticatedSocket, next: (err?: Error) => void) => {
  const key = 'global_events';
  const result = socketLimiter.check(key, 100, 1000);

  if (!result.allowed) {
    socket.emit(SOCKET_EVENTS.RATE_LIMIT, {
      action: 'global_event',
      limit: 100,
      remaining: result.remaining,
      resetTime: result.resetTime
    });
    return next(new Error('Global event rate limit exceeded'));
  }

  next();
};

// Custom rate limiter factory
export const createSocketRateLimit = (maxRequests: number, windowMs: number) => {
  return (eventName: string) => socketRateLimit(maxRequests, windowMs, eventName);
};

// User-based rate limiter with Redis support (for future scalability)
export class RedisSocketRateLimiter {
  private redis: any;

  constructor(redisClient: any) {
    this.redis = redisClient;
  }

  async check(key: string, maxRequests: number, windowMs: number): Promise<{ allowed: boolean; remaining: number; resetTime: Date }> {
    try {
      const now = Date.now();
      const windowKey = `${key}:${Math.floor(now / windowMs)}`;

      const currentCount = await this.redis.incr(windowKey);
      await this.redis.expire(windowKey, Math.ceil(windowMs / 1000));

      const allowed = currentCount <= maxRequests;
      const remaining = Math.max(0, maxRequests - currentCount);
      const resetTime = new Date(now + windowMs);

      return { allowed, remaining, resetTime };
    } catch (error) {
      console.error('Redis rate limit error:', error);
      // Fallback to allow on Redis error
      return { allowed: true, remaining: maxRequests - 1, resetTime: new Date(Date.now() + windowMs) };
    }
  }
}