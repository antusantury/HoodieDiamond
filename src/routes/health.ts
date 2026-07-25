import express from 'express';
import { CacheService } from '../utils/cache';
import { connectDatabase, disconnectDatabase } from '../utils/database';
import { Logger } from '../utils/logger';

const router = express.Router();
const logger = Logger.getInstance();
const cacheService = CacheService.getInstance();

/**
 * Health check endpoint
 * GET /health
 */
router.get('/health', async (req, res) => {
  const healthCheck = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    services: {
      database: 'unknown',
      cache: 'unknown'
    },
    metrics: {
      activeConnections: 0,
      totalRequests: 0,
      errorRate: 0
    }
  };

  try {
    // Check database connection
    try {
      // Simple ping to check if database is accessible
      const mongoose = require('mongoose');
      if (mongoose.connection.readyState === 1) {
        healthCheck.services.database = 'healthy';
      } else {
        // In test mode or when database is skipped, this is expected
        if (process.env.NODE_ENV === 'test' || process.env.SKIP_DATABASE_CONNECTION === 'true') {
          healthCheck.services.database = 'skipped';
        } else {
          healthCheck.services.database = 'unhealthy';
          healthCheck.status = 'degraded';
        }
      }
    } catch (dbError) {
      // In test mode or when database is skipped, this is expected
      if (process.env.NODE_ENV === 'test' || process.env.SKIP_DATABASE_CONNECTION === 'true') {
        healthCheck.services.database = 'skipped';
      } else {
        healthCheck.services.database = 'unhealthy';
        healthCheck.status = 'degraded';
        logger.logSystemEvent('error', 'HealthCheck', 'Database health check failed', dbError);
      }
    }

    // Check cache service
    try {
      const cacheStats = await cacheService.getStats();
      if (cacheStats.redis || cacheStats.memoryCacheSize >= 0) {
        healthCheck.services.cache = 'healthy';
      } else {
        healthCheck.services.cache = 'unhealthy';
        healthCheck.status = 'degraded';
      }
    } catch (cacheError) {
      healthCheck.services.cache = 'unhealthy';
      healthCheck.status = 'degraded';
      logger.logSystemEvent('error', 'HealthCheck', 'Cache health check failed', cacheError);
    }

    // Set HTTP status code based on overall health
    const statusCode = healthCheck.status === 'ok' ? 200 :
                      healthCheck.status === 'degraded' ? 206 : 503;

    res.status(statusCode).json(healthCheck);

  } catch (error) {
    logger.logSystemEvent('error', 'HealthCheck', 'Health check failed', error);
    healthCheck.status = 'error';
    res.status(503).json(healthCheck);
  }
});

/**
 * Readiness check endpoint
 * GET /ready
 */
router.get('/ready', async (req, res) => {
  try {
    // Check if all critical services are available
    const mongoose = require('mongoose');
    const dbReady = mongoose.connection.readyState === 1;

    const cacheStats = await cacheService.getStats();
    const cacheReady = cacheStats.redis || cacheStats.memoryCacheSize >= 0;

    // In test mode or when database is skipped, database readiness is not required
    const skipDatabase = process.env.NODE_ENV === 'test' || process.env.SKIP_DATABASE_CONNECTION === 'true';

    if ((dbReady || skipDatabase) && cacheReady) {
      res.status(200).json({
        status: 'ready',
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(503).json({
        status: 'not ready',
        timestamp: new Date().toISOString(),
        services: {
          database: dbReady || skipDatabase,
          cache: cacheReady
        }
      });
    }
  } catch (error) {
    logger.logSystemEvent('error', 'ReadinessCheck', 'Readiness check failed', error);
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Metrics endpoint for monitoring
 * GET /metrics
 */
router.get('/metrics', async (req, res) => {
  try {
    const metrics = {
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      cache: await cacheService.getStats(),
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        pid: process.pid
      }
    };

    res.json(metrics);
  } catch (error) {
    logger.logSystemEvent('error', 'Metrics', 'Metrics collection failed', error);
    res.status(500).json({
      error: 'Failed to collect metrics',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;