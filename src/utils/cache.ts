import { createClient, RedisClientType } from 'redis';
import { Logger } from './logger';

const logger = Logger.getInstance();

export class CacheService {
  private static instance: CacheService;
  private redisClient: RedisClientType | null = null;
  private memoryCache: Map<string, { value: any; expiry: number }> = new Map();

  private constructor() {
    this.initializeRedis();
  }

  public static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }
    return CacheService.instance;
  }

  private async initializeRedis(): Promise<void> {
    try {
      if (process.env.REDIS_URL) {
        this.redisClient = createClient({
          url: process.env.REDIS_URL
        });

        this.redisClient.on('error', (err: any) => {
          logger.logSystemEvent('error', 'CacheService', 'Redis error', err);
        });

        this.redisClient.on('connect', () => {
          logger.logSystemEvent('info', 'CacheService', 'Connected to Redis');
        });

        await this.redisClient.connect();
      } else {
        logger.logSystemEvent('info', 'CacheService', 'Redis URL not provided, using memory cache only');
      }
    } catch (error) {
      logger.logSystemEvent('error', 'CacheService', 'Failed to initialize Redis', error);
    }
  }

  /**
   * Set a value in cache with optional TTL
   */
  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    try {
      const serializedValue = JSON.stringify(value);

      if (this.redisClient && this.redisClient.isOpen) {
        if (ttlSeconds) {
          await this.redisClient.setEx(key, ttlSeconds, serializedValue);
        } else {
          await this.redisClient.set(key, serializedValue);
        }
      } else {
        // Fallback to memory cache
        const expiry = ttlSeconds ? Date.now() + (ttlSeconds * 1000) : 0;
        this.memoryCache.set(key, { value, expiry });
      }
    } catch (error) {
      logger.logSystemEvent('error', 'CacheService', 'Error setting cache value', { key, error });
      throw error;
    }
  }

  /**
   * Get a value from cache
   */
  async get<T = any>(key: string): Promise<T | null> {
    try {
      if (this.redisClient && this.redisClient.isOpen) {
        const value = await this.redisClient.get(key);
        if (value) {
          return JSON.parse(value);
        }
      } else {
        // Check memory cache
        const cached = this.memoryCache.get(key);
        if (cached) {
          if (cached.expiry === 0 || cached.expiry > Date.now()) {
            return cached.value;
          } else {
            // Expired, remove from cache
            this.memoryCache.delete(key);
          }
        }
      }

      return null;
    } catch (error) {
      logger.logSystemEvent('error', 'CacheService', 'Error getting cache value', { key, error });
      return null;
    }
  }

  /**
   * Delete a value from cache
   */
  async delete(key: string): Promise<void> {
    try {
      if (this.redisClient && this.redisClient.isOpen) {
        await this.redisClient.del(key);
      } else {
        this.memoryCache.delete(key);
      }
    } catch (error) {
      logger.logSystemEvent('error', 'CacheService', 'Error deleting cache value', { key, error });
      throw error;
    }
  }

  /**
   * Check if key exists in cache
   */
  async exists(key: string): Promise<boolean> {
    try {
      if (this.redisClient && this.redisClient.isOpen) {
        const exists = await this.redisClient.exists(key);
        return exists === 1;
      } else {
        const cached = this.memoryCache.get(key);
        return cached !== undefined && (cached.expiry === 0 || cached.expiry > Date.now());
      }
    } catch (error) {
      logger.logSystemEvent('error', 'CacheService', 'Error checking cache existence', { key, error });
      return false;
    }
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    try {
      if (this.redisClient && this.redisClient.isOpen) {
        await this.redisClient.flushAll();
      } else {
        this.memoryCache.clear();
      }
    } catch (error) {
      logger.logSystemEvent('error', 'CacheService', 'Error clearing cache', error);
      throw error;
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{
    redis: boolean;
    memoryCacheSize: number;
    redisConnected: boolean;
  }> {
    return {
      redis: !!this.redisClient,
      memoryCacheSize: this.memoryCache.size,
      redisConnected: this.redisClient ? this.redisClient.isOpen : false
    };
  }

  /**
   * Close Redis connection
   */
  async close(): Promise<void> {
    if (this.redisClient) {
      await this.redisClient.quit();
    }
  }
}