import MarketplaceService from '../services/MarketplaceService';
import User from '../models/User';
import Item from '../models/Item';
import UserInventory from '../models/UserInventory';
import MarketplaceListing from '../models/MarketplaceListing';
import TransactionHistory from '../models/TransactionHistory';

describe('MarketplaceService', () => {
  let marketplaceService: MarketplaceService;

  beforeEach(() => {
    marketplaceService = MarketplaceService.getInstance();
  });

  describe('createListing', () => {
    it('should create a valid marketplace listing', async () => {
      const mockInventory = {
        _id: 'inventory123',
        user_id: 'seller123',
        item_id: 'item123',
        quantity: 10
      };

      const mockItem = {
        _id: 'item123',
        name: 'Test Item'
      };

      // Mock database calls
      (UserInventory.findOne as jest.Mock) = jest.fn().mockResolvedValue(mockInventory);
      (Item.findById as jest.Mock) = jest.fn().mockResolvedValue(mockItem);
      (MarketplaceListing.prototype.save as jest.Mock) = jest.fn().mockResolvedValue({
        _id: 'listing123',
        seller_id: 'seller123',
        quantity: 5,
        price_per_unit: 2,
        total_price: 10,
        fee_amount: 0.5
      });

      const result = await marketplaceService.createListing({
        sellerId: 'seller123',
        itemId: 'item123',
        inventoryId: 'inventory123',
        quantity: 5,
        pricePerUnit: 2
      });

      expect(result.success).toBe(true);
      expect(result.listing).toBeDefined();
    });

    it('should reject listing with price below minimum', async () => {
      const result = await marketplaceService.createListing({
        sellerId: 'seller123',
        itemId: 'item123',
        inventoryId: 'inventory123',
        quantity: 5,
        pricePerUnit: 0.5 // Below 1 TON minimum
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Minimum price per unit is 1 TON');
    });
  });

  describe('purchaseListing', () => {
    it('should process a valid marketplace purchase', async () => {
      const mockListing = {
        _id: 'listing123',
        seller_id: 'seller123',
        item_id: 'item123',
        inventory_id: 'inventory123',
        quantity: 5,
        price_per_unit: 2,
        status: 'active'
      };

      const mockBuyer = {
        _id: 'buyer123',
        balance: 100,
        save: jest.fn()
      };

      const mockSeller = {
        _id: 'seller123',
        balance: 50,
        save: jest.fn()
      };

      const mockInventory = {
        _id: 'inventory123',
        quantity: 5,
        save: jest.fn()
      };

      // Mock database calls
      (MarketplaceListing.findById as jest.Mock) = jest.fn().mockResolvedValue(mockListing);
      (User.findById as jest.Mock) = jest.fn()
        .mockResolvedValueOnce(mockBuyer)
        .mockResolvedValueOnce(mockSeller);
      (UserInventory.findById as jest.Mock) = jest.fn().mockResolvedValue(mockInventory);
      (UserInventory.findOne as jest.Mock) = jest.fn().mockResolvedValue(null);
      (UserInventory.prototype.save as jest.Mock) = jest.fn().mockResolvedValue({});
      (TransactionHistory.create as jest.Mock) = jest.fn().mockResolvedValue([{ _id: 'tx123' }]);
      (MarketplaceListing.prototype.save as jest.Mock) = jest.fn().mockResolvedValue(mockListing);

      const result = await marketplaceService.purchaseListing({
        buyerId: 'buyer123',
        listingId: 'listing123',
        quantity: 2
      });

      expect(result.success).toBe(true);
      expect(mockBuyer.balance).toBe(96); // 100 - 4 (2 * 2)
      expect(mockSeller.balance).toBe(53.8); // 50 + 3.8 (4 - 0.2 fee)
    });

    it('should reject purchase from own listing', async () => {
      const mockListing = {
        _id: 'listing123',
        seller_id: 'seller123',
        status: 'active'
      };

      (MarketplaceListing.findById as jest.Mock) = jest.fn().mockResolvedValue(mockListing);

      const result = await marketplaceService.purchaseListing({
        buyerId: 'seller123', // Same as seller
        listingId: 'listing123',
        quantity: 1
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Cannot purchase your own listing');
    });
  });

  describe('cancelListing', () => {
    it('should cancel an active listing', async () => {
      const mockListing = {
        _id: 'listing123',
        seller_id: 'seller123',
        status: 'active',
        save: jest.fn()
      };

      (MarketplaceListing.findOne as jest.Mock) = jest.fn().mockResolvedValue(mockListing);

      const result = await marketplaceService.cancelListing('seller123', 'listing123');

      expect(result.success).toBe(true);
      expect(mockListing.status).toBe('cancelled');
      expect(mockListing.save).toHaveBeenCalled();
    });
  });
});