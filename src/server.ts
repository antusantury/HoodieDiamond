import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { connectDatabase } from './utils/database';
import { seedProbabilityConfigurations, seedSampleUsers, seedSampleItems, seedSampleInventory } from './utils/seedData';
import { ChanceService } from './services/ChanceService';
import { SocketService } from './services/SocketService';
import { MonitoringService } from './services/MonitoringService';
import chanceRoutes from './routes/chance';
import gameRoutes from './routes/games';
import userRoutes from './routes/users';
import inventoryRoutes from './routes/inventory';
import paymentRoutes from './routes/payments';
import marketplaceRoutes from './routes/marketplace';
import marketplaceEnhancedRoutes from './routes/marketplaceEnhanced';
import analyticsRoutes from './routes/analytics';
import abTestingRoutes from './routes/abtesting';
import balanceRoutes from './routes/balance';
import gamemodeRoutes from './routes/gamemodes';
import mobileRoutes from './routes/mobile';
import paymentMethodRoutes from './routes/paymentMethods';
import balanceVerificationRoutes from './routes/balanceVerification';
import feedbackRoutes from './routes/feedback';
import healthRoutes from './routes/health';
import { apiLimiter } from './middleware/rateLimiter';

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true
  }
});
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Apply rate limiting to all API routes
app.use('/api/', apiLimiter);

// Routes
app.use('/api/chance', chanceRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/users', userRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/marketplace', marketplaceEnhancedRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/abtesting', abTestingRoutes);
app.use('/api/balance', balanceRoutes);
app.use('/api/gamemodes', gamemodeRoutes);
app.use('/api/mobile', mobileRoutes);
app.use('/api/payment-methods', paymentMethodRoutes);
app.use('/api/balance-verification', balanceVerificationRoutes);
app.use('/api/feedback', feedbackRoutes);

// Health and monitoring routes
app.use('/health', healthRoutes);
app.use('/api/health', healthRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);

  // Record error in monitoring
  const monitoringService = MonitoringService.getInstance();
  monitoringService.recordError(err, {
    url: req.url,
    method: req.method,
    userAgent: req.get('User-Agent'),
    ip: req.ip
  });

  res.status(err.status || 500).json({
    error: {
      message: err.message || 'Internal server error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    }
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: {
      message: 'Route not found',
      path: req.originalUrl,
      method: req.method
    }
  });
});

// Initialize and start server
async function startServer() {
  try {
    // Connect to database (optional in test mode)
    try {
      await connectDatabase();
    } catch (dbError) {
      if (process.env.NODE_ENV === 'test' || process.env.SKIP_DATABASE_CONNECTION === 'true') {
        console.warn('Database connection failed, but continuing in test mode...');
      } else {
        throw dbError;
      }
    }

    // Seed initial data (skip if database not available)
    if (process.env.NODE_ENV !== 'test' && process.env.SKIP_DATABASE_CONNECTION !== 'true') {
      try {
        await seedProbabilityConfigurations();
        await seedSampleUsers();
        await seedSampleItems();
        await seedSampleInventory();
      } catch (seedError) {
        console.warn('Failed to seed initial data:', seedError);
      }
    }

    // Initialize Chance Service (skip if database not available)
    if (process.env.NODE_ENV !== 'test' && process.env.SKIP_DATABASE_CONNECTION !== 'true') {
      try {
        const chanceService = ChanceService.getInstance();
        await chanceService.initialize();
      } catch (chanceError) {
        console.warn('Failed to initialize Chance Service:', chanceError);
        // Continue without Chance Service in test mode
      }
    }

    // Initialize Socket Service
    const socketService = SocketService.getInstance(io);

    // Setup Redis adapter for scalability (optional)
    if (process.env.REDIS_URL) {
      try {
        const pubClient = createClient({ url: process.env.REDIS_URL });
        const subClient = pubClient.duplicate();

        io.adapter(createAdapter(pubClient, subClient));
        console.log('Redis adapter enabled for Socket.io');
      } catch (redisError) {
        console.warn('Failed to setup Redis adapter:', redisError);
      }
    }

    // Start server
    server.listen(PORT, () => {
      console.log(`Chance System server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`Database connected: ${process.env.SKIP_DATABASE_CONNECTION !== 'true'}`);
      console.log(`Socket.io enabled with Redis adapter: ${!!process.env.REDIS_URL}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

startServer();