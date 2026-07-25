import { Request, Response } from 'express';

// Simple in-memory rate limiter (replace with express-rate-limit when available)
class SimpleRateLimiter {
  private requests = new Map<string, { count: number; resetTime: number }>();

  check(key: string, maxRequests: number, windowMs: number): boolean {
    const now = Date.now();
    const record = this.requests.get(key);

    if (!record || now > record.resetTime) {
      this.requests.set(key, { count: 1, resetTime: now + windowMs });
      return true;
    }

    if (record.count >= maxRequests) {
      return false;
    }

    record.count++;
    return true;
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

const limiter = new SimpleRateLimiter();

// General API rate limiter: 1000 requests per 15 minutes
export const apiLimiter = (req: Request, res: Response, next: any) => {
  const key = req.ip || 'unknown';
  const allowed = limiter.check(key, 1000, 15 * 60 * 1000);

  if (!allowed) {
    return res.status(429).json({
      error: 'Too many requests from this IP, please try again later.'
    });
  }

  // Set rate limit headers
  res.set({
    'X-RateLimit-Limit': '1000',
    'X-RateLimit-Remaining': '999', // Simplified
    'X-RateLimit-Reset': new Date(Date.now() + 15 * 60 * 1000).toISOString()
  });

  next();
};

// Strict limiter for game actions: 10 requests per second
export const gameActionLimiter = (req: Request, res: Response, next: any) => {
  if (req.path === '/health') return next();

  const key = req.ip || 'unknown';
  const allowed = limiter.check(key, 10, 1000);

  if (!allowed) {
    return res.status(429).json({
      error: 'Too many game actions, please slow down.'
    });
  }

  next();
};

// Chance system specific limiter: 100 requests per minute
export const chanceLimiter = (req: Request, res: Response, next: any) => {
  const key = req.ip || 'unknown';
  const allowed = limiter.check(key, 100, 60 * 1000);

  if (!allowed) {
    return res.status(429).json({
      error: 'Chance system rate limit exceeded.'
    });
  }

  next();
};

// Provably fair seed generation limiter: 10 per minute
export const seedGenerationLimiter = (req: Request, res: Response, next: any) => {
  const key = req.ip || 'unknown';
  const allowed = limiter.check(key, 10, 60 * 1000);

  if (!allowed) {
    return res.status(429).json({
      error: 'Seed generation rate limit exceeded.'
    });
  }

  next();
};

// Custom middleware for user-based rate limiting
export const createUserRateLimit = (maxRequests: number, windowMs: number) => {
  const userRequests = new Map<string, { count: number; resetTime: number }>();

  return (req: Request, res: Response, next: any) => {
    const userId = (req as any).user?.id || req.ip;
    const now = Date.now();

    const userRecord = userRequests.get(userId);

    if (!userRecord || now > userRecord.resetTime) {
      // Reset window
      userRequests.set(userId, { count: 1, resetTime: now + windowMs });
      return next();
    }

    if (userRecord.count >= maxRequests) {
      return res.status(429).json({
        error: 'User rate limit exceeded. Please try again later.'
      });
    }

    userRecord.count++;
    next();
  };
};

// User-based game action limiter: 1000 per hour per user
export const userGameActionLimiter = createUserRateLimit(1000, 60 * 60 * 1000);