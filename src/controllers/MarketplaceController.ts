import { Request, Response } from 'express';
import MarketplaceService from '../services/MarketplaceService';
import { Logger } from '../utils/logger';

export class MarketplaceController {
  private marketplaceService: MarketplaceService;
  private logger: Logger;

  constructor() {
    this.marketplaceService = MarketplaceService.getInstance();
    this.logger = Logger.getInstance();
  }

  async createListing(req: Request, res: Response) {
    try {
      const { sellerId, itemId, inventoryId, quantity, pricePerUnit, description } = req.body;

      if (!sellerId || !itemId || !inventoryId || !quantity || !pricePerUnit) {
        return res.status(400).json({
          error: 'Missing required fields: sellerId, itemId, inventoryId, quantity, pricePerUnit'
        });
      }

      // Validate quantity and price
      if (quantity <= 0 || pricePerUnit < 1) {
        return res.status(400).json({
          error: 'Quantity must be positive and price per unit must be at least 1 TON'
        });
      }

      const result = await this.marketplaceService.createListing({
        sellerId,
        itemId,
        inventoryId,
        quantity,
        pricePerUnit,
        description
      });

      if (result.success) {
        res.json({
          success: true,
          listing: result.listing
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceController', 'Create listing error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async purchaseListing(req: Request, res: Response) {
    try {
      const { buyerId, listingId, quantity } = req.body;

      if (!buyerId || !listingId || !quantity) {
        return res.status(400).json({
          error: 'Missing required fields: buyerId, listingId, quantity'
        });
      }

      // Validate quantity
      if (quantity <= 0) {
        return res.status(400).json({ error: 'Quantity must be positive' });
      }

      const result = await this.marketplaceService.purchaseListing({
        buyerId,
        listingId,
        quantity
      });

      if (result.success) {
        res.json({
          success: true,
          listing: result.listing,
          transaction: result.transaction
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceController', 'Purchase listing error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async cancelListing(req: Request, res: Response) {
    try {
      const { sellerId, listingId } = req.body;

      if (!sellerId || !listingId) {
        return res.status(400).json({
          error: 'Missing required fields: sellerId, listingId'
        });
      }

      const result = await this.marketplaceService.cancelListing(sellerId, listingId);

      if (result.success) {
        res.json({
          success: true,
          listing: result.listing
        });
      } else {
        res.status(400).json({ error: result.error });
      }
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceController', 'Cancel listing error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getListings(req: Request, res: Response) {
    try {
      const {
        itemId,
        sellerId,
        minPrice,
        maxPrice,
        page = 1,
        limit = 20
      } = req.query;

      const filters: any = {};

      if (itemId) filters.itemId = itemId;
      if (sellerId) filters.sellerId = sellerId;
      if (minPrice) filters.minPrice = Number(minPrice);
      if (maxPrice) filters.maxPrice = Number(maxPrice);

      const listings = await this.marketplaceService.getActiveListings(filters);

      // Simple pagination (in a real app, this would be more sophisticated)
      const startIndex = (Number(page) - 1) * Number(limit);
      const endIndex = startIndex + Number(limit);
      const paginatedListings = listings.slice(startIndex, endIndex);

      res.json({
        listings: paginatedListings,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: listings.length,
          pages: Math.ceil(listings.length / Number(limit))
        }
      });
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceController', 'Get listings error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getUserListings(req: Request, res: Response) {
    try {
      const { userId } = req.params;
      const { status, page = 1, limit = 20 } = req.query;

      if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      // This would need to be implemented in MarketplaceService
      // For now, return placeholder
      res.json({
        listings: [],
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: 0
        }
      });
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceController', 'Get user listings error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getListingDetails(req: Request, res: Response) {
    try {
      const { listingId } = req.params;

      if (!listingId) {
        return res.status(400).json({ error: 'Listing ID is required' });
      }

      // This would need to be implemented in MarketplaceService
      // For now, return placeholder
      res.json({
        listing: {}
      });
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceController', 'Get listing details error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getMarketStats(req: Request, res: Response) {
    try {
      // This would need to be implemented in MarketplaceService
      // For now, return placeholder
      res.json({
        stats: {
          totalListings: 0,
          totalVolume: 0,
          averagePrice: 0,
          topItems: []
        }
      });
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceController', 'Get market stats error', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

export default MarketplaceController;