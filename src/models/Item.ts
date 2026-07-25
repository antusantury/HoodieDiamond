import mongoose, { Schema, Document } from 'mongoose';
import { IItem } from '../types';

const ItemSchema: Schema = new Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  rarity: {
    type: String,
    required: true,
    enum: ['common', 'rare', 'epic', 'legendary']
  },
  value: { type: Number, required: true, min: 0 },
  category: { type: String, required: true }, // e.g., 'weapon', 'armor', 'cosmetic'
  attributes: { type: Schema.Types.Mixed }, // Flexible attributes for different item types
  image_url: { type: String },
  active: { type: Boolean, default: true },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
ItemSchema.index({ rarity: 1, active: 1 });
ItemSchema.index({ category: 1, active: 1 });
ItemSchema.index({ value: 1 });

export default mongoose.model<IItem & Document>('Item', ItemSchema);