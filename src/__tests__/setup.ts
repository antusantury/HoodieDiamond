import { connectDatabase, disconnectDatabase } from '../utils/database';

// Skip database connection for unit tests that don't need it
const skipDatabase = process.env.SKIP_DB_TESTS === 'true' || process.env.NODE_ENV === 'test';

beforeAll(async () => {
  if (!skipDatabase) {
    try {
      // Connect to test database
      process.env.MONGODB_URI = 'mongodb://localhost:27017/hoodie-diamond-test';
      await connectDatabase();
    } catch (error) {
      console.warn('MongoDB not available, skipping database tests');
      process.env.SKIP_DB_TESTS = 'true';
    }
  }
});

afterAll(async () => {
  if (!skipDatabase && process.env.SKIP_DB_TESTS !== 'true') {
    // Disconnect from test database
    await disconnectDatabase();
  }
});

beforeEach(async () => {
  if (!skipDatabase && process.env.SKIP_DB_TESTS !== 'true') {
    // Clear all collections before each test
    const mongoose = require('mongoose');
    const collections = mongoose.connection.collections;

    for (const key in collections) {
      const collection = collections[key];
      await collection.deleteMany({});
    }
  }
});