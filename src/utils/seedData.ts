import ProbabilityConfiguration from '../models/ProbabilityConfiguration';
import User from '../models/User';
import Item from '../models/Item';
import UserInventory from '../models/UserInventory';

/**
 * Seeds initial probability configurations for the Chance System
 */
export const seedProbabilityConfigurations = async (): Promise<void> => {
  try {
    // Check if configurations already exist
    const existingConfigs = await ProbabilityConfiguration.countDocuments();
    if (existingConfigs > 0) {
      console.log('Probability configurations already exist, skipping seed');
      return;
    }

    const configurations = [
      {
        game_mode: 'slots',
        version: 1,
        base_probabilities: {
          winProbability: 0.4,
          symbols: [
            { id: 0, name: 'Cherry', payout: [0, 2, 5, 10] },
            { id: 1, name: 'Lemon', payout: [0, 0, 3, 6] },
            { id: 2, name: 'Orange', payout: [0, 0, 4, 8] },
            { id: 3, name: 'Plum', payout: [0, 0, 5, 10] },
            { id: 4, name: 'Bell', payout: [0, 0, 8, 15] },
            { id: 5, name: 'Bar', payout: [0, 0, 10, 20] },
            { id: 6, name: 'Double Bar', payout: [0, 0, 15, 30] },
            { id: 7, name: 'Triple Bar', payout: [0, 0, 20, 40] },
            { id: 8, name: 'Seven', payout: [0, 0, 50, 100] },
            { id: 9, name: 'Diamond', payout: [0, 0, 0, 200] }
          ]
        },
        house_edge_target: 0.035, // 3.5% house edge for 96.5% RTP
        adjustment_rules: {
          high_balance_threshold: 500,
          high_balance_reduction: 0.15,
          low_balance_threshold: 50,
          low_balance_boost: 0.08,
          sensitivity: 1.0
        },
        active: true
      },
      {
        game_mode: 'cases',
        version: 1,
        base_probabilities: {
          dropRate: 0.5,
          items: [
            { name: 'Common Skin', value: 10, rarity: 'common', probability: 0.5 },
            { name: 'Uncommon Skin', value: 25, rarity: 'uncommon', probability: 0.3 },
            { name: 'Rare Skin', value: 75, rarity: 'rare', probability: 0.15 },
            { name: 'Epic Skin', value: 200, rarity: 'epic', probability: 0.04 },
            { name: 'Legendary Skin', value: 500, rarity: 'legendary', probability: 0.01 }
          ]
        },
        house_edge_target: 0.08, // 8%
        adjustment_rules: {
          high_balance_threshold: 500,
          high_balance_reduction: 0.15,
          low_balance_threshold: 50,
          low_balance_boost: 0.08,
          sensitivity: 0.8
        },
        active: true
      },
      {
        game_mode: 'contract',
        version: 1,
        base_probabilities: {
          upProbability: 0.333,
          sameProbability: 0.333,
          downProbability: 0.334,
          itemCount: 3
        },
        house_edge_target: 0.05, // 5%
        adjustment_rules: {
          high_balance_threshold: 500,
          high_balance_reduction: 0.15,
          low_balance_threshold: 50,
          low_balance_boost: 0.08,
          sensitivity: 0.6
        },
        active: true
      },
      {
        game_mode: 'upgrade',
        version: 1,
        base_probabilities: {
          successRate: 0.2,
          valueRatio: 2,
          failureModes: ['destroy', 'downgrade', 'keep']
        },
        house_edge_target: 0.25, // 25%
        adjustment_rules: {
          high_balance_threshold: 500,
          high_balance_reduction: 0.15,
          low_balance_threshold: 50,
          low_balance_boost: 0.08,
          sensitivity: 1.2
        },
        active: true
      }
    ];

    for (const config of configurations) {
      await ProbabilityConfiguration.create(config);
    }

    console.log(`Seeded ${configurations.length} probability configurations`);
  } catch (error) {
    console.error('Failed to seed probability configurations:', error);
    throw error;
  }
};

export const seedSampleUsers = async (): Promise<void> => {
  try {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      console.log('Sample users already exist, skipping seed');
      return;
    }

    const users = [
      {
        username: 'admin',
        email: 'admin@hoodiediamond.com',
        password: 'admin123',
        balance: 10000,
        role: 'admin',
        statistics: {
          totalGamesPlayed: 0,
          totalWins: 0,
          totalLosses: 0,
          totalSpent: 0,
          totalEarned: 0,
          winRate: 0,
          favoriteGameMode: '',
          lastGamePlayed: null
        }
      },
      {
        username: 'testuser1',
        email: 'test1@example.com',
        password: 'password123',
        balance: 1000,
        role: 'user',
        statistics: {
          totalGamesPlayed: 25,
          totalWins: 12,
          totalLosses: 13,
          totalSpent: 500,
          totalEarned: 450,
          winRate: 48,
          favoriteGameMode: 'slots',
          lastGamePlayed: new Date()
        }
      },
      {
        username: 'testuser2',
        email: 'test2@example.com',
        password: 'password123',
        balance: 2500,
        role: 'user',
        statistics: {
          totalGamesPlayed: 50,
          totalWins: 30,
          totalLosses: 20,
          totalSpent: 1000,
          totalEarned: 1200,
          winRate: 60,
          favoriteGameMode: 'cases',
          lastGamePlayed: new Date(Date.now() - 86400000) // 1 day ago
        }
      }
    ];

    for (const userData of users) {
      await User.create(userData);
    }

    console.log(`Seeded ${users.length} sample users`);
  } catch (error) {
    console.error('Failed to seed sample users:', error);
    throw error;
  }
};

export const seedSampleItems = async (): Promise<void> => {
  try {
    const existingItems = await Item.countDocuments();
    if (existingItems > 0) {
      console.log('Sample items already exist, skipping seed');
      return;
    }

    const items = [
      // Common items
      {
        name: 'Basic Sword',
        description: 'A simple iron sword for beginners',
        rarity: 'common',
        value: 50,
        category: 'weapon',
        attributes: { damage: 10, durability: 100 },
        active: true
      },
      {
        name: 'Leather Armor',
        description: 'Basic leather protection',
        rarity: 'common',
        value: 75,
        category: 'armor',
        attributes: { defense: 5, durability: 80 },
        active: true
      },
      {
        name: 'Health Potion',
        description: 'Restores 50 HP',
        rarity: 'common',
        value: 25,
        category: 'consumable',
        attributes: { healAmount: 50, stackable: true },
        active: true
      },

      // Rare items
      {
        name: 'Steel Sword',
        description: 'A well-crafted steel sword',
        rarity: 'rare',
        value: 200,
        category: 'weapon',
        attributes: { damage: 25, durability: 150 },
        active: true
      },
      {
        name: 'Chainmail Armor',
        description: 'Reinforced chainmail protection',
        rarity: 'rare',
        value: 300,
        category: 'armor',
        attributes: { defense: 15, durability: 120 },
        active: true
      },
      {
        name: 'Mana Potion',
        description: 'Restores 100 MP',
        rarity: 'rare',
        value: 100,
        category: 'consumable',
        attributes: { manaAmount: 100, stackable: true },
        active: true
      },

      // Epic items
      {
        name: 'Enchanted Blade',
        description: 'A blade infused with magical energy',
        rarity: 'epic',
        value: 800,
        category: 'weapon',
        attributes: { damage: 50, durability: 200, magicDamage: 20 },
        active: true
      },
      {
        name: 'Dragon Scale Armor',
        description: 'Armor made from dragon scales',
        rarity: 'epic',
        value: 1200,
        category: 'armor',
        attributes: { defense: 40, durability: 180, fireResistance: 30 },
        active: true
      },

      // Legendary items
      {
        name: 'Excalibur',
        description: 'The legendary sword of kings',
        rarity: 'legendary',
        value: 5000,
        category: 'weapon',
        attributes: { damage: 100, durability: 500, holyDamage: 50, luck: 10 },
        active: true
      },
      {
        name: 'Aegis Shield',
        description: 'An impenetrable shield of legend',
        rarity: 'legendary',
        value: 4500,
        category: 'armor',
        attributes: { defense: 80, durability: 400, reflection: 25, immunity: ['poison', 'curse'] },
        active: true
      }
    ];

    for (const itemData of items) {
      await Item.create(itemData);
    }

    console.log(`Seeded ${items.length} sample items`);
  } catch (error) {
    console.error('Failed to seed sample items:', error);
    throw error;
  }
};

export const seedSampleInventory = async (): Promise<void> => {
  try {
    const existingInventory = await UserInventory.countDocuments();
    if (existingInventory > 0) {
      console.log('Sample inventory already exists, skipping seed');
      return;
    }

    // Get users and items
    const users = await User.find({ username: { $in: ['testuser1', 'testuser2'] } });
    const items = await Item.find({ active: true });

    if (users.length === 0 || items.length === 0) {
      console.log('Users or items not found, skipping inventory seed');
      return;
    }

    const inventoryEntries = [];

    // Give testuser1 some basic items
    const user1 = users.find(u => u.username === 'testuser1');
    if (user1) {
      const basicSword = items.find(i => i.name === 'Basic Sword');
      const healthPotion = items.find(i => i.name === 'Health Potion');

      if (basicSword) {
        inventoryEntries.push({
          user_id: user1._id,
          item_id: basicSword._id,
          quantity: 1,
          source: 'admin_grant'
        });
      }

      if (healthPotion) {
        inventoryEntries.push({
          user_id: user1._id,
          item_id: healthPotion._id,
          quantity: 5,
          source: 'admin_grant'
        });
      }
    }

    // Give testuser2 some better items
    const user2 = users.find(u => u.username === 'testuser2');
    if (user2) {
      const steelSword = items.find(i => i.name === 'Steel Sword');
      const chainmailArmor = items.find(i => i.name === 'Chainmail Armor');
      const manaPotion = items.find(i => i.name === 'Mana Potion');

      if (steelSword) {
        inventoryEntries.push({
          user_id: user2._id,
          item_id: steelSword._id,
          quantity: 1,
          source: 'admin_grant'
        });
      }

      if (chainmailArmor) {
        inventoryEntries.push({
          user_id: user2._id,
          item_id: chainmailArmor._id,
          quantity: 1,
          source: 'admin_grant'
        });
      }

      if (manaPotion) {
        inventoryEntries.push({
          user_id: user2._id,
          item_id: manaPotion._id,
          quantity: 3,
          source: 'admin_grant'
        });
      }
    }

    for (const entry of inventoryEntries) {
      await UserInventory.create(entry);
    }

    console.log(`Seeded ${inventoryEntries.length} sample inventory entries`);
  } catch (error) {
    console.error('Failed to seed sample inventory:', error);
    throw error;
  }
};