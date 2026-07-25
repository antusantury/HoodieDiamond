const mongoose = require('mongoose');

/**
 * Database indexing script for performance optimization
 * Run this script to create necessary indexes for production
 */

async function createIndexes() {
  try {
    console.log('Creating database indexes...');

    // User collection indexes
    const User = mongoose.model('User');
    await User.collection.createIndex({ email: 1 }, { unique: true });
    await User.collection.createIndex({ username: 1 }, { unique: true });
    await User.collection.createIndex({ 'statistics.totalGamesPlayed': -1 });
    await User.collection.createIndex({ 'statistics.winRate': -1 });
    await User.collection.createIndex({ balance: -1 });
    await User.collection.createIndex({ lastLogin: -1 });
    console.log('✓ User indexes created');

    // UserInventory collection indexes
    const UserInventory = mongoose.model('UserInventory');
    await UserInventory.collection.createIndex({ user_id: 1, item_id: 1 }, { unique: true });
    await UserInventory.collection.createIndex({ user_id: 1 });
    await UserInventory.collection.createIndex({ item_id: 1 });
    await UserInventory.collection.createIndex({ quantity: -1 });
    await UserInventory.collection.createIndex({ acquired_at: -1 });
    console.log('✓ UserInventory indexes created');

    // Item collection indexes
    const Item = mongoose.model('Item');
    await Item.collection.createIndex({ name: 1 });
    await Item.collection.createIndex({ rarity: 1 });
    await Item.collection.createIndex({ category: 1 });
    await Item.collection.createIndex({ value: -1 });
    await Item.collection.createIndex({ active: 1 });
    console.log('✓ Item indexes created');

    // GameSession collection indexes
    const GameSession = mongoose.model('GameSession');
    await GameSession.collection.createIndex({ user_id: 1 });
    await GameSession.collection.createIndex({ session_id: 1 }, { unique: true });
    await GameSession.collection.createIndex({ game_mode: 1 });
    await GameSession.collection.createIndex({ created_at: -1 });
    await GameSession.collection.createIndex({ outcome: 1 });
    await GameSession.collection.createIndex({ user_id: 1, created_at: -1 });
    console.log('✓ GameSession indexes created');

    // ChanceAudit collection indexes
    const ChanceAudit = mongoose.model('ChanceAudit');
    await ChanceAudit.collection.createIndex({ user_id: 1 });
    await ChanceAudit.collection.createIndex({ session_id: 1 });
    await ChanceAudit.collection.createIndex({ game_mode: 1 });
    await ChanceAudit.collection.createIndex({ timestamp: -1 });
    await ChanceAudit.collection.createIndex({ user_id: 1, timestamp: -1 });
    console.log('✓ ChanceAudit indexes created');

    // TransactionHistory collection indexes
    const TransactionHistory = mongoose.model('TransactionHistory');
    await TransactionHistory.collection.createIndex({ user_id: 1 });
    await TransactionHistory.collection.createIndex({ type: 1 });
    await TransactionHistory.collection.createIndex({ reference_type: 1 });
    await TransactionHistory.collection.createIndex({ created_at: -1 });
    await TransactionHistory.collection.createIndex({ user_id: 1, created_at: -1 });
    await TransactionHistory.collection.createIndex({ amount: -1 });
    console.log('✓ TransactionHistory indexes created');

    // MarketplaceListing collection indexes
    const MarketplaceListing = mongoose.model('MarketplaceListing');
    await MarketplaceListing.collection.createIndex({ seller_id: 1 });
    await MarketplaceListing.collection.createIndex({ item_id: 1 });
    await MarketplaceListing.collection.createIndex({ status: 1 });
    await MarketplaceListing.collection.createIndex({ price_per_unit: -1 });
    await MarketplaceListing.collection.createIndex({ created_at: -1 });
    await MarketplaceListing.collection.createIndex({ status: 1, created_at: -1 });
    console.log('✓ MarketplaceListing indexes created');

    // Case collection indexes
    const Case = mongoose.model('Case');
    await Case.collection.createIndex({ name: 1 });
    await Case.collection.createIndex({ active: 1 });
    await Case.collection.createIndex({ cost: -1 });
    console.log('✓ Case indexes created');

    // PaymentMethod collection indexes
    const PaymentMethod = mongoose.model('PaymentMethod');
    await PaymentMethod.collection.createIndex({ user_id: 1 });
    await PaymentMethod.collection.createIndex({ type: 1 });
    await PaymentMethod.collection.createIndex({ active: 1 });
    console.log('✓ PaymentMethod indexes created');

    // KYC collection indexes
    const KYC = mongoose.model('KYC');
    await KYC.collection.createIndex({ user_id: 1 }, { unique: true });
    await KYC.collection.createIndex({ status: 1 });
    await KYC.collection.createIndex({ submitted_at: -1 });
    console.log('✓ KYC indexes created');

    // ProbabilityConfiguration collection indexes
    const ProbabilityConfiguration = mongoose.model('ProbabilityConfiguration');
    await ProbabilityConfiguration.collection.createIndex({ game_mode: 1, version: -1 });
    await ProbabilityConfiguration.collection.createIndex({ active: 1 });
    console.log('✓ ProbabilityConfiguration indexes created');

    console.log('All database indexes created successfully!');
  } catch (error) {
    console.error('Error creating indexes:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  createIndexes().then(() => {
    console.log('Index creation completed');
    process.exit(0);
  });
}

module.exports = { createIndexes };