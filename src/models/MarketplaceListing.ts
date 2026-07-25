import mongoose, { Schema, Document } from 'mongoose';

export interface IMarketplaceListing extends Document {
  _id: string;
  seller_id: string;
  item_id: string;
  inventory_id: string; // Reference to UserInventory
  quantity: number;
  price_per_unit: number; // In TON
  total_price: number;
  fee_amount: number; // 5% fee
  status: 'active' | 'sold' | 'cancelled' | 'expired';
  currency: 'TON' | 'USD' | 'EUR' | 'BTC' | 'ETH';
  minimum_purchase?: number;
  description?: string;
  listing_type: 'fixed_price' | 'auction' | 'offer_only';
  auction_start_price?: number;
  auction_current_bid?: number;
  auction_end_time?: Date;
  auction_winner?: string;
  tags: string[];
  condition: 'new' | 'used' | 'damaged';
  shipping_info?: {
    available: boolean;
    cost?: number;
    methods: string[];
    estimated_delivery?: string;
  };
  return_policy?: string;
  warranty?: string;
  featured: boolean;
  priority_score: number; // For search ranking
  view_count: number;
  favorite_count: number;
  created_at: Date;
  updated_at: Date;
  expires_at: Date;
  sold_at?: Date;
  buyer_id?: string;
  transaction_id?: string;
}

const MarketplaceListingSchema: Schema = new Schema({
  seller_id: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'User'
  },
  item_id: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'Item'
  },
  inventory_id: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'UserInventory'
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  price_per_unit: {
    type: Number,
    required: true,
    min: 1 // Minimum 1 TON per unit
  },
  total_price: {
    type: Number,
    required: true,
    min: 1
  },
  fee_amount: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    required: true,
    enum: ['active', 'sold', 'cancelled', 'expired'],
    default: 'active'
  },
  currency: {
    type: String,
    required: true,
    enum: ['TON', 'USD', 'EUR', 'BTC', 'ETH'],
    default: 'TON'
  },
  minimum_purchase: {
    type: Number,
    default: 1
  },
  description: {
    type: String,
    maxlength: 1000
  },
  listing_type: {
    type: String,
    required: true,
    enum: ['fixed_price', 'auction', 'offer_only'],
    default: 'fixed_price'
  },
  auction_start_price: { type: Number },
  auction_current_bid: { type: Number },
  auction_end_time: { type: Date },
  auction_winner: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  tags: [{ type: String }],
  condition: {
    type: String,
    required: true,
    enum: ['new', 'used', 'damaged'],
    default: 'new'
  },
  shipping_info: {
    available: { type: Boolean, default: false },
    cost: { type: Number },
    methods: [{ type: String }],
    estimated_delivery: { type: String }
  },
  return_policy: { type: String },
  warranty: { type: String },
  featured: { type: Boolean, default: false },
  priority_score: { type: Number, default: 0 },
  view_count: { type: Number, default: 0 },
  favorite_count: { type: Number, default: 0 },
  expires_at: {
    type: Date,
    required: true,
    default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
  },
  sold_at: { type: Date },
  buyer_id: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  transaction_id: {
    type: Schema.Types.ObjectId,
    ref: 'TransactionHistory'
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
MarketplaceListingSchema.index({ seller_id: 1, status: 1 });
MarketplaceListingSchema.index({ item_id: 1, status: 1 });
MarketplaceListingSchema.index({ status: 1, created_at: -1 });
MarketplaceListingSchema.index({ expires_at: 1 });
MarketplaceListingSchema.index({ price_per_unit: 1 });
MarketplaceListingSchema.index({ listing_type: 1, status: 1 });
MarketplaceListingSchema.index({ tags: 1 });
MarketplaceListingSchema.index({ condition: 1 });
MarketplaceListingSchema.index({ featured: 1, priority_score: -1 });
MarketplaceListingSchema.index({ currency: 1 });
MarketplaceListingSchema.index({ auction_end_time: 1 });

// Pre-save middleware to calculate total price and fee
MarketplaceListingSchema.pre('save', function(next) {
  this.total_price = this.price_per_unit * this.quantity;
  this.fee_amount = Math.ceil(this.total_price * 0.05); // 5% fee, rounded up
  next();
});

// Virtual for remaining time
MarketplaceListingSchema.virtual('time_remaining').get(function() {
  return Math.max(0, this.expires_at.getTime() - Date.now());
});

export default mongoose.model<IMarketplaceListing>('MarketplaceListing', MarketplaceListingSchema);