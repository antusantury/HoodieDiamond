import mongoose, { Schema, Document } from 'mongoose';

export interface ITransactionHistory extends Document {
  _id: string;
  user_id: string;
  type: 'deposit' | 'withdrawal' | 'bet' | 'win' | 'item_purchase' | 'item_sale' | 'transfer' | 'admin_adjustment';
  amount: number;
  balance_before: number;
  balance_after: number;
  description: string;
  reference_id?: string; // Game session ID, item ID, etc.
  reference_type?: 'game_session' | 'item' | 'user' | 'admin';
  metadata?: any; // Additional transaction details
  ip_address: string;
  user_agent: string;
  created_at: Date;
}

const TransactionHistorySchema: Schema = new Schema({
  user_id: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'User'
  },
  type: {
    type: String,
    required: true,
    enum: ['deposit', 'withdrawal', 'bet', 'win', 'item_purchase', 'item_sale', 'transfer', 'admin_adjustment', 'marketplace_fee']
  },
  amount: {
    type: Number,
    required: true
  },
  balance_before: {
    type: Number,
    required: true,
    min: 0
  },
  balance_after: {
    type: Number,
    required: true,
    min: 0
  },
  description: {
    type: String,
    required: true,
    maxlength: 500
  },
  reference_id: {
    type: String
  },
  reference_type: {
    type: String,
    enum: ['game_session', 'item', 'user', 'admin']
  },
  metadata: {
    type: Schema.Types.Mixed
  },
  ip_address: {
    type: String,
    required: true
  },
  user_agent: {
    type: String,
    required: true
  },
  created_at: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false }
});

// Indexes for performance
TransactionHistorySchema.index({ user_id: 1, created_at: -1 });
TransactionHistorySchema.index({ type: 1, created_at: -1 });
TransactionHistorySchema.index({ reference_id: 1, reference_type: 1 });
TransactionHistorySchema.index({ created_at: -1 });

export default mongoose.model<ITransactionHistory>('TransactionHistory', TransactionHistorySchema);