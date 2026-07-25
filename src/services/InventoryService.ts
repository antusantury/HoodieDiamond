import UserInventory from '../models/UserInventory';
import Item from '../models/Item';
import { IUserInventory, IItem } from '../types';
import { InventoryItem, InventoryTransferRequest } from '../types';
import { Logger } from '../utils/logger';

const logger = Logger.getInstance();

export class InventoryService {
  static getInstance(): InventoryService {
    return new InventoryService();
  }
  /**
   * Get user's complete inventory
   */
  static async getUserInventory(userId: string): Promise<InventoryItem[]> {
    try {
      const inventory = await UserInventory.find({ user_id: userId })
        .populate('item_id')
        .sort({ acquired_at: -1 });

      return inventory.map(inv => ({
        item: inv.item_id as unknown as IItem,
        quantity: inv.quantity,
        acquired_at: inv.acquired_at,
        source: inv.source
      }));
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryService', 'Error getting user inventory', error);
      throw new Error('Failed to get user inventory');
    }
  }

  /**
   * Add item to user's inventory
   */
  static async addItemToInventory(
    userId: string,
    itemId: string,
    quantity: number,
    source: IUserInventory['source'],
    sourceSessionId?: string
  ): Promise<IUserInventory> {
    try {
      // Check if item exists
      const item = await Item.findById(itemId);
      if (!item) {
        throw new Error('Item not found');
      }

      // Check if user already has this item
      let inventoryItem = await UserInventory.findOne({
        user_id: userId,
        item_id: itemId
      });

      if (inventoryItem) {
        // Update quantity
        inventoryItem.quantity += quantity;
        inventoryItem.updated_at = new Date();
        await inventoryItem.save();
      } else {
        // Create new inventory entry
        inventoryItem = new UserInventory({
          user_id: userId,
          item_id: itemId,
          quantity,
          source,
          source_session_id: sourceSessionId
        });
        await inventoryItem.save();
      }

      return inventoryItem;
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryService', 'Error adding item to inventory', error);
      throw error;
    }
  }

  /**
   * Remove item from user's inventory
   */
  static async removeItemFromInventory(
    userId: string,
    itemId: string,
    quantity: number
  ): Promise<boolean> {
    try {
      const inventoryItem = await UserInventory.findOne({
        user_id: userId,
        item_id: itemId
      });

      if (!inventoryItem) {
        throw new Error('Item not found in inventory');
      }

      if (inventoryItem.quantity < quantity) {
        throw new Error('Insufficient quantity in inventory');
      }

      if (inventoryItem.quantity === quantity) {
        // Remove entire entry
        await UserInventory.findByIdAndDelete(inventoryItem._id);
      } else {
        // Reduce quantity
        inventoryItem.quantity -= quantity;
        inventoryItem.updated_at = new Date();
        await inventoryItem.save();
      }

      return true;
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryService', 'Error removing item from inventory', error);
      throw error;
    }
  }

  /**
   * Transfer item between users
   */
  static async transferItem(request: InventoryTransferRequest): Promise<boolean> {
    const session = await UserInventory.startSession();
    session.startTransaction();

    try {
      // Check if sender has the item
      const senderInventory = await UserInventory.findOne({
        user_id: request.fromUserId,
        item_id: request.itemId
      }).session(session);

      if (!senderInventory || senderInventory.quantity < request.quantity) {
        throw new Error('Insufficient items to transfer');
      }

      // Remove from sender
      if (senderInventory.quantity === request.quantity) {
        await UserInventory.findByIdAndDelete(senderInventory._id).session(session);
      } else {
        senderInventory.quantity -= request.quantity;
        senderInventory.updated_at = new Date();
        await senderInventory.save({ session });
      }

      // Add to receiver
      let receiverInventory = await UserInventory.findOne({
        user_id: request.toUserId,
        item_id: request.itemId
      }).session(session);

      if (receiverInventory) {
        receiverInventory.quantity += request.quantity;
        receiverInventory.updated_at = new Date();
        await receiverInventory.save({ session });
      } else {
        receiverInventory = new UserInventory({
          user_id: request.toUserId,
          item_id: request.itemId,
          quantity: request.quantity,
          source: 'admin_grant' // Transfer is considered admin action
        });
        await receiverInventory.save({ session });
      }

      await session.commitTransaction();
      return true;
    } catch (error) {
      await session.abortTransaction();
      logger.logSystemEvent('error', 'InventoryService', 'Error transferring item', error);
      throw error;
    } finally {
      session.endSession();
    }
  }

  /**
   * Get inventory item count for user
   */
  static async getItemCount(userId: string, itemId: string): Promise<number> {
    try {
      const inventoryItem = await UserInventory.findOne({
        user_id: userId,
        item_id: itemId
      });

      return inventoryItem ? inventoryItem.quantity : 0;
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryService', 'Error getting item count', error);
      throw new Error('Failed to get item count');
    }
  }

  /**
   * Check if user has sufficient quantity of item
   */
  static async hasItem(userId: string, itemId: string, quantity: number): Promise<boolean> {
    try {
      const count = await this.getItemCount(userId, itemId);
      return count >= quantity;
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryService', 'Error checking item availability', error);
      return false;
    }
  }

  /**
   * Get inventory summary (item counts by rarity)
   */
  static async getInventorySummary(userId: string): Promise<{
    totalItems: number;
    byRarity: { [key: string]: number };
    byCategory: { [key: string]: number };
  }> {
    try {
      const inventory = await UserInventory.find({ user_id: userId })
        .populate('item_id', 'rarity category')
        .lean();

      const summary = {
        totalItems: 0,
        byRarity: {} as { [key: string]: number },
        byCategory: {} as { [key: string]: number }
      };

      inventory.forEach(inv => {
        const item = inv.item_id as unknown as IItem;
        summary.totalItems += inv.quantity;

        // Count by rarity
        summary.byRarity[item.rarity] = (summary.byRarity[item.rarity] || 0) + inv.quantity;

        // Count by category
        summary.byCategory[item.category] = (summary.byCategory[item.category] || 0) + inv.quantity;
      });

      return summary;
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryService', 'Error getting inventory summary', error);
      throw new Error('Failed to get inventory summary');
    }
  }

  /**
   * Get items by category
   */
  static async getItemsByCategory(userId: string, category: string): Promise<InventoryItem[]> {
    try {
      const inventory = await UserInventory.find({ user_id: userId })
        .populate({
          path: 'item_id',
          match: { category }
        })
        .sort({ acquired_at: -1 });

      return inventory
        .filter(inv => inv.item_id) // Filter out null items
        .map(inv => ({
          item: inv.item_id as unknown as IItem,
          quantity: inv.quantity,
          acquired_at: inv.acquired_at,
          source: inv.source
        }));
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryService', 'Error getting items by category', error);
      throw new Error('Failed to get items by category');
    }
  }

  /**
   * Get items by rarity
   */
  static async getItemsByRarity(userId: string, rarity: string): Promise<InventoryItem[]> {
    try {
      const inventory = await UserInventory.find({ user_id: userId })
        .populate({
          path: 'item_id',
          match: { rarity }
        })
        .sort({ acquired_at: -1 });

      return inventory
        .filter(inv => inv.item_id) // Filter out null items
        .map(inv => ({
          item: inv.item_id as unknown as IItem,
          quantity: inv.quantity,
          acquired_at: inv.acquired_at,
          source: inv.source
        }));
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryService', 'Error getting items by rarity', error);
      throw new Error('Failed to get items by rarity');
    }
  }
}