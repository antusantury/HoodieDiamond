import { Request, Response } from 'express';
import { InventoryService } from '../services/InventoryService';
import { InventoryTransferRequest } from '../types';
import { Logger } from '../utils/logger';

const logger = Logger.getInstance();

export class InventoryController {
  /**
   * Get user's complete inventory
   */
  static async getInventory(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const inventory = await InventoryService.getUserInventory(req.user.id);
      res.json({ inventory });
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryController', 'Error getting inventory', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get inventory summary
   */
  static async getInventorySummary(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const summary = await InventoryService.getInventorySummary(req.user.id);
      res.json({ summary });
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryController', 'Error getting inventory summary', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get items by category
   */
  static async getItemsByCategory(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { category } = req.params;
      if (!category) {
        return res.status(400).json({ error: 'Category parameter is required' });
      }

      const items = await InventoryService.getItemsByCategory(req.user.id, category);
      res.json({ items });
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryController', 'Error getting items by category', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get items by rarity
   */
  static async getItemsByRarity(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { rarity } = req.params;
      if (!rarity) {
        return res.status(400).json({ error: 'Rarity parameter is required' });
      }

      const validRarities = ['common', 'rare', 'epic', 'legendary'];
      if (!validRarities.includes(rarity)) {
        return res.status(400).json({ error: 'Invalid rarity value' });
      }

      const items = await InventoryService.getItemsByRarity(req.user.id, rarity);
      res.json({ items });
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryController', 'Error getting items by rarity', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Add item to inventory (admin function)
   */
  static async addItem(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { itemId, quantity, source, sourceSessionId } = req.body;

      if (!itemId || !quantity || !source) {
        return res.status(400).json({
          error: 'Item ID, quantity, and source are required'
        });
      }

      if (quantity <= 0) {
        return res.status(400).json({ error: 'Quantity must be positive' });
      }

      const inventoryItem = await InventoryService.addItemToInventory(
        req.user.id,
        itemId,
        quantity,
        source,
        sourceSessionId
      );

      logger.logSystemEvent('info', 'InventoryController',
        `Item added to inventory: ${itemId} x${quantity} for user ${req.user.id}`);

      res.json({
        message: 'Item added to inventory successfully',
        inventoryItem
      });
    } catch (error: any) {
      logger.logSystemEvent('error', 'InventoryController', 'Error adding item to inventory', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Remove item from inventory
   */
  static async removeItem(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { itemId, quantity } = req.body;

      if (!itemId || !quantity) {
        return res.status(400).json({
          error: 'Item ID and quantity are required'
        });
      }

      if (quantity <= 0) {
        return res.status(400).json({ error: 'Quantity must be positive' });
      }

      const success = await InventoryService.removeItemFromInventory(
        req.user.id,
        itemId,
        quantity
      );

      if (!success) {
        return res.status(404).json({ error: 'Item not found in inventory' });
      }

      logger.logSystemEvent('info', 'InventoryController',
        `Item removed from inventory: ${itemId} x${quantity} for user ${req.user.id}`);

      res.json({ message: 'Item removed from inventory successfully' });
    } catch (error: any) {
      logger.logSystemEvent('error', 'InventoryController', 'Error removing item from inventory', error);
      if (error.message === 'Item not found in inventory' ||
          error.message === 'Insufficient quantity in inventory') {
        return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Transfer item between users
   */
  static async transferItem(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { toUserId, itemId, quantity } = req.body;

      if (!toUserId || !itemId || !quantity) {
        return res.status(400).json({
          error: 'Recipient user ID, item ID, and quantity are required'
        });
      }

      if (quantity <= 0) {
        return res.status(400).json({ error: 'Quantity must be positive' });
      }

      if (req.user.id === toUserId) {
        return res.status(400).json({ error: 'Cannot transfer items to yourself' });
      }

      const transferRequest: InventoryTransferRequest = {
        fromUserId: req.user.id,
        toUserId,
        itemId,
        quantity
      };

      const success = await InventoryService.transferItem(transferRequest);

      if (!success) {
        return res.status(400).json({ error: 'Transfer failed' });
      }

      logger.logSystemEvent('info', 'InventoryController',
        `Item transferred: ${itemId} x${quantity} from ${req.user.id} to ${toUserId}`);

      res.json({ message: 'Item transferred successfully' });
    } catch (error: any) {
      logger.logSystemEvent('error', 'InventoryController', 'Error transferring item', error);
      if (error.message === 'Insufficient items to transfer') {
        return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Check if user has specific item and quantity
   */
  static async checkItemAvailability(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { itemId, quantity } = req.query;

      if (!itemId) {
        return res.status(400).json({ error: 'Item ID is required' });
      }

      const qty = quantity ? parseInt(quantity as string) : 1;
      if (isNaN(qty) || qty <= 0) {
        return res.status(400).json({ error: 'Invalid quantity' });
      }

      const hasItem = await InventoryService.hasItem(req.user.id, itemId as string, qty);
      res.json({ available: hasItem, itemId, requiredQuantity: qty });
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryController', 'Error checking item availability', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get item count for user
   */
  static async getItemCount(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { itemId } = req.params;

      if (!itemId) {
        return res.status(400).json({ error: 'Item ID is required' });
      }

      const count = await InventoryService.getItemCount(req.user.id, itemId);
      res.json({ itemId, count });
    } catch (error) {
      logger.logSystemEvent('error', 'InventoryController', 'Error getting item count', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}