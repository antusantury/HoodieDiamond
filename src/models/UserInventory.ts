import mongoose, { Schema, Document } from 'mongoose';
import { IUserInventory } from '../types';

const UserInventorySchema: Schema = new Schema({
  user_id: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
  item_id: { type: Schema.Types.ObjectId, required: true, ref: 'Item' },
  quantity: { type: Number, required: true, min: 0, default: 1 },
  acquired_at: { type: Date, default: Date.now },
  source: {
    type: String,
    required: true,
    enum: ['case_opening', 'contract_merge', 'purchase', 'reward', 'admin_grant']
  },
  source_session_id: { type: String }, // Reference to game session if applicable
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
UserInventorySchema.index({ user_id: 1, item_id: 1 }, { unique: true });
UserInventorySchema.index({ user_id: 1, acquired_at: -1 });
UserInventorySchema.index({ source: 1, source_session_id: 1 });

export default mongoose.model<IUserInventory & Document>('UserInventory', UserInventorySchema);