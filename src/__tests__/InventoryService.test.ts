import { InventoryService } from '../services/InventoryService';
import User from '../models/User';
import Item from '../models/Item';
import UserInventory from '../models/UserInventory';
import { InventoryTransferRequest } from '../types';

describe('InventoryService', () => {
  let testUser: any;
  let testItem: any;
  let testItem2: any;

  beforeEach(async () => {
    // Clear collections
    await User.deleteMany({});
    await Item.deleteMany({});
    await UserInventory.deleteMany({});

    // Create test user
    testUser = new User({
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
      balance: 1000
    });
    await testUser.save();

    // Create test items
    testItem = new Item({
      name: 'Test Sword',
      description: 'A test sword',
      rarity: 'common',
      value: 100,
      category: 'weapon',
      active: true
    });
    await testItem.save();

    testItem2 = new Item({
      name: 'Test Shield',
      description: 'A test shield',
      rarity: 'rare',
      value: 200,
      category: 'armor',
      active: true
    });
    await testItem2.save();
  });

  describe('addItemToInventory', () => {
    it('should add new item to inventory', async () => {
      const inventoryItem = await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        1,
        'admin_grant'
      );

      expect(inventoryItem).toBeDefined();
      expect(inventoryItem.quantity).toBe(1);
      expect(inventoryItem.source).toBe('admin_grant');

      // Check inventory was created
      const inventory = await UserInventory.findOne({
        user_id: testUser._id,
        item_id: testItem._id
      });
      expect(inventory).toBeDefined();
      expect(inventory?.quantity).toBe(1);
    });

    it('should increase quantity for existing item', async () => {
      // Add item first time
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        2,
        'admin_grant'
      );

      // Add same item again
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        3,
        'case_opening'
      );

      const inventory = await UserInventory.findOne({
        user_id: testUser._id,
        item_id: testItem._id
      });
      expect(inventory?.quantity).toBe(5);
      expect(inventory?.source).toBe('case_opening'); // Last source should be updated
    });

    it('should throw error for non-existent item', async () => {
      await expect(InventoryService.addItemToInventory(
        testUser._id.toString(),
        'nonexistentid',
        1,
        'admin_grant'
      )).rejects.toThrow('Item not found');
    });
  });

  describe('removeItemFromInventory', () => {
    it('should remove partial quantity from inventory', async () => {
      // Add 5 items
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        5,
        'admin_grant'
      );

      // Remove 3 items
      const success = await InventoryService.removeItemFromInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        3
      );

      expect(success).toBe(true);

      const inventory = await UserInventory.findOne({
        user_id: testUser._id,
        item_id: testItem._id
      });
      expect(inventory?.quantity).toBe(2);
    });

    it('should remove entire inventory entry when quantity reaches zero', async () => {
      // Add 2 items
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        2,
        'admin_grant'
      );

      // Remove all items
      const success = await InventoryService.removeItemFromInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        2
      );

      expect(success).toBe(true);

      const inventory = await UserInventory.findOne({
        user_id: testUser._id,
        item_id: testItem._id
      });
      expect(inventory).toBeNull();
    });

    it('should throw error when trying to remove more than available', async () => {
      // Add 2 items
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        2,
        'admin_grant'
      );

      // Try to remove 5 items
      await expect(InventoryService.removeItemFromInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        5
      )).rejects.toThrow('Insufficient quantity in inventory');
    });
  });

  describe('transferItem', () => {
    let recipientUser: any;

    beforeEach(async () => {
      // Create recipient user
      recipientUser = new User({
        username: 'recipient',
        email: 'recipient@example.com',
        password: 'password123',
        balance: 500
      });
      await recipientUser.save();

      // Give sender some items
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        5,
        'admin_grant'
      );
    });

    it('should transfer items between users', async () => {
      const transferRequest: InventoryTransferRequest = {
        fromUserId: testUser._id.toString(),
        toUserId: recipientUser._id.toString(),
        itemId: testItem._id.toString(),
        quantity: 3
      };

      const success = await InventoryService.transferItem(transferRequest);
      expect(success).toBe(true);

      // Check sender's inventory
      const senderInventory = await UserInventory.findOne({
        user_id: testUser._id,
        item_id: testItem._id
      });
      expect(senderInventory?.quantity).toBe(2);

      // Check recipient's inventory
      const recipientInventory = await UserInventory.findOne({
        user_id: recipientUser._id,
        item_id: testItem._id
      });
      expect(recipientInventory?.quantity).toBe(3);
      expect(recipientInventory?.source).toBe('admin_grant'); // Transfer is considered admin action
    });

    it('should throw error when sender has insufficient items', async () => {
      const transferRequest: InventoryTransferRequest = {
        fromUserId: testUser._id.toString(),
        toUserId: recipientUser._id.toString(),
        itemId: testItem._id.toString(),
        quantity: 10 // More than available
      };

      await expect(InventoryService.transferItem(transferRequest))
        .rejects.toThrow('Insufficient items to transfer');
    });
  });

  describe('getUserInventory', () => {
    it('should return user inventory with populated items', async () => {
      // Add multiple items
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        2,
        'case_opening'
      );
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem2._id.toString(),
        1,
        'purchase'
      );

      const inventory = await InventoryService.getUserInventory(testUser._id.toString());

      expect(inventory).toHaveLength(2);
      expect(inventory[0].item.name).toBe(testItem.name);
      expect(inventory[0].quantity).toBe(2);
      expect(inventory[0].source).toBe('case_opening');
      expect(inventory[1].item.name).toBe(testItem2.name);
      expect(inventory[1].quantity).toBe(1);
      expect(inventory[1].source).toBe('purchase');
    });
  });

  describe('getInventorySummary', () => {
    it('should return inventory summary with counts by rarity and category', async () => {
      // Add items of different rarities and categories
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        3, // common weapon
        'case_opening'
      );
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem2._id.toString(),
        2, // rare armor
        'purchase'
      );

      const summary = await InventoryService.getInventorySummary(testUser._id.toString());

      expect(summary.totalItems).toBe(5);
      expect(summary.byRarity.common).toBe(3);
      expect(summary.byRarity.rare).toBe(2);
      expect(summary.byCategory.weapon).toBe(3);
      expect(summary.byCategory.armor).toBe(2);
    });
  });

  describe('hasItem', () => {
    it('should return true when user has sufficient quantity', async () => {
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        5,
        'admin_grant'
      );

      const hasItem = await InventoryService.hasItem(
        testUser._id.toString(),
        testItem._id.toString(),
        3
      );
      expect(hasItem).toBe(true);
    });

    it('should return false when user has insufficient quantity', async () => {
      await InventoryService.addItemToInventory(
        testUser._id.toString(),
        testItem._id.toString(),
        2,
        'admin_grant'
      );

      const hasItem = await InventoryService.hasItem(
        testUser._id.toString(),
        testItem._id.toString(),
        5
      );
      expect(hasItem).toBe(false);
    });
  });
});