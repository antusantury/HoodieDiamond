import mongoose from 'mongoose';
import { Logger } from '../utils/logger';
import User from '../models/User';
import Item from '../models/Item';
import UserInventory from '../models/UserInventory';
import MarketplaceListing from '../models/MarketplaceListing';
import TransactionHistory from '../models/TransactionHistory';

export interface CreateListingRequest {
  sellerId: string;
  itemId: string;
  inventoryId: string;
  quantity: number;
  pricePerUnit: number;
  description?: string;
}

export interface PurchaseRequest {
  buyerId: string;
  listingId: string;
  quantity: number;
}

export interface MarketplaceResult {
  success: boolean;
  listing?: any;
  transaction?: any;
  error?: string;
}

class MarketplaceService {
  private static instance: MarketplaceService;
  private logger: Logger;

  static getInstance(): MarketplaceService {
    if (!MarketplaceService.instance) {
      MarketplaceService.instance = new MarketplaceService();
    }
    return MarketplaceService.instance;
  }

  private constructor() {
    this.logger = Logger.getInstance();
  }

  async createListing(request: CreateListingRequest): Promise<MarketplaceResult> {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { sellerId, itemId, inventoryId, quantity, pricePerUnit, description } = request;

      // Validate minimum price (1 TON)
      if (pricePerUnit < 1) {
        return { success: false, error: 'Minimum price per unit is 1 TON' };
      }

      // Check if user has the item in inventory
      const inventoryItem = await UserInventory.findOne({
        _id: inventoryId,
        user_id: sellerId,
        item_id: itemId,
        quantity: { $gte: quantity }
      }).session(session);

      if (!inventoryItem) {
        return { success: false, error: 'Insufficient item quantity in inventory' };
      }

      // Check if item exists
      const item = await Item.findById(itemId).session(session);
      if (!item) {
        return { success: false, error: 'Item not found' };
      }

      // Calculate total price and fee
      const totalPrice = pricePerUnit * quantity;
      const feeAmount = Math.ceil(totalPrice * 0.05); // 5% fee

      // Create marketplace listing
      const listing = new MarketplaceListing({
        seller_id: sellerId,
        item_id: itemId,
        inventory_id: inventoryId,
        quantity,
        price_per_unit: pricePerUnit,
        total_price: totalPrice,
        fee_amount: feeAmount,
        description,
        status: 'active',
        currency: 'TON',
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      });

      await listing.save({ session });

      // Reserve the items in inventory (could implement a separate reserved_quantity field)
      // For now, we'll handle this during purchase

      await session.commitTransaction();

      this.logger.logSystemEvent('info', 'MarketplaceService', `Marketplace listing created: ${listing._id} by user ${sellerId}`);

      return { success: true, listing };
    } catch (error: any) {
      await session.abortTransaction();
      this.logger.logSystemEvent('error', 'MarketplaceService', 'Create listing error', error);
      return { success: false, error: error.message };
    } finally {
      session.endSession();
    }
  }

  async purchaseListing(request: PurchaseRequest): Promise<MarketplaceResult> {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { buyerId, listingId, quantity } = request;

      // Get listing
      const listing = await MarketplaceListing.findById(listingId).session(session);
      if (!listing || listing.status !== 'active') {
        return { success: false, error: 'Listing not found or not active' };
      }

      // Check if buyer is not the seller
      if (listing.seller_id.toString() === buyerId) {
        return { success: false, error: 'Cannot purchase your own listing' };
      }

      // Check quantity
      if (quantity > listing.quantity) {
        return { success: false, error: 'Requested quantity exceeds available' };
      }

      // Get buyer and seller
      const buyer = await User.findById(buyerId).session(session);
      const seller = await User.findById(listing.seller_id).session(session);

      if (!buyer || !seller) {
        return { success: false, error: 'User not found' };
      }

      // Calculate costs
      const purchasePrice = listing.price_per_unit * quantity;
      const feeAmount = Math.ceil(purchasePrice * 0.05);

      // Check buyer balance
      if (buyer.balance < purchasePrice) {
        return { success: false, error: 'Insufficient balance' };
      }

      // Check inventory availability
      const inventoryItem = await UserInventory.findById(listing.inventory_id).session(session);
      if (!inventoryItem || inventoryItem.quantity < quantity) {
        return { success: false, error: 'Insufficient inventory' };
      }

      // Process the transaction
      const totalCost = purchasePrice;

      // Update balances
      buyer.balance -= totalCost;
      seller.balance += (purchasePrice - feeAmount); // Seller gets price minus fee

      await buyer.save({ session });
      await seller.save({ session });

      // Update inventory
      if (inventoryItem.quantity === quantity) {
        // Remove inventory item if all quantity sold
        await UserInventory.findByIdAndDelete(listing.inventory_id).session(session);
      } else {
        inventoryItem.quantity -= quantity;
        await inventoryItem.save({ session });
      }

      // Check if buyer already has this item
      let buyerInventory = await UserInventory.findOne({
        user_id: buyerId,
        item_id: listing.item_id
      }).session(session);

      if (buyerInventory) {
        buyerInventory.quantity += quantity;
        await buyerInventory.save({ session });
      } else {
        buyerInventory = new UserInventory({
          user_id: buyerId,
          item_id: listing.item_id,
          quantity,
          acquired_at: new Date(),
          source: 'purchase',
          source_session_id: listing._id.toString(),
        });
        await buyerInventory.save({ session });
      }

      // Update listing
      listing.quantity -= quantity;
      if (listing.quantity === 0) {
        listing.status = 'sold';
        listing.sold_at = new Date();
        listing.buyer_id = buyerId;
      }
      await listing.save({ session });

      // Create transaction records
      const transaction = await TransactionHistory.create([{
        user_id: buyerId,
        type: 'item_purchase',
        amount: -totalCost,
        balance_before: buyer.balance + totalCost,
        balance_after: buyer.balance,
        description: `Purchased ${quantity}x ${listing.item_id} from marketplace`,
        reference_id: listing._id.toString(),
        reference_type: 'item',
        metadata: { seller_id: seller._id, fee_amount: feeAmount },
        ip_address: 'system',
        user_agent: 'system',
      }, {
        user_id: seller._id,
        type: 'item_sale',
        amount: purchasePrice - feeAmount,
        balance_before: seller.balance - (purchasePrice - feeAmount),
        balance_after: seller.balance,
        description: `Sold ${quantity}x ${listing.item_id} on marketplace`,
        reference_id: listing._id.toString(),
        reference_type: 'item',
        metadata: { buyer_id: buyerId, fee_amount: feeAmount },
        ip_address: 'system',
        user_agent: 'system',
      }], { session });

      listing.transaction_id = transaction[0]._id;
      await listing.save({ session });

      await session.commitTransaction();

      this.logger.logSystemEvent('info', 'MarketplaceService', `Marketplace purchase completed: ${quantity}x ${listing.item_id} by ${buyerId} from ${seller._id}`);

      return { success: true, listing, transaction: transaction[0] };
    } catch (error: any) {
      await session.abortTransaction();
      this.logger.logSystemEvent('error', 'MarketplaceService', 'Purchase listing error', error);
      return { success: false, error: error.message };
    } finally {
      session.endSession();
    }
  }

  async cancelListing(sellerId: string, listingId: string): Promise<MarketplaceResult> {
    try {
      const listing = await MarketplaceListing.findOne({
        _id: listingId,
        seller_id: sellerId,
        status: 'active'
      });

      if (!listing) {
        return { success: false, error: 'Listing not found or cannot be cancelled' };
      }

      listing.status = 'cancelled';
      await listing.save();

      this.logger.logSystemEvent('info', 'MarketplaceService', `Marketplace listing cancelled: ${listingId} by user ${sellerId}`);

      return { success: true, listing };
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceService', 'Cancel listing error', error);
      return { success: false, error: error.message };
    }
  }

  async getActiveListings(filters: any = {}): Promise<any[]> {
    try {
      const query: any = { status: 'active' };

      if (filters.itemId) query.item_id = filters.itemId;
      if (filters.sellerId) query.seller_id = filters.sellerId;
      if (filters.minPrice) query.price_per_unit = { $gte: filters.minPrice };
      if (filters.maxPrice) query.price_per_unit = { ...query.price_per_unit, $lte: filters.maxPrice };

      const listings = await MarketplaceListing.find(query)
        .populate('seller_id', 'username')
        .populate('item_id')
        .sort({ created_at: -1 });

      return listings;
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceService', 'Get listings error', error);
      return [];
    }
  }

  async expireListings(): Promise<void> {
    try {
      const expiredListings = await MarketplaceListing.updateMany(
        { status: 'active', expires_at: { $lt: new Date() } },
        { status: 'expired' }
      );

      if (expiredListings.modifiedCount > 0) {
        this.logger.logSystemEvent('info', 'MarketplaceService', `Expired ${expiredListings.modifiedCount} marketplace listings`);
      }
    } catch (error: any) {
      this.logger.logSystemEvent('error', 'MarketplaceService', 'Expire listings error', error);
    }
  }
}

export default MarketplaceService;