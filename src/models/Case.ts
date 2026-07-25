import mongoose, { Schema, Document } from 'mongoose';
import { ICase } from '../types';

const CaseSchema: Schema = new Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  cost: { type: Number, required: true, min: 0 },
  rarity: {
    type: String,
    required: true,
    enum: ['common', 'rare', 'epic', 'legendary']
  },
  gameMode: {
    type: String,
    required: true,
    enum: ['standard', 'premium', 'tournament', 'seasonal', 'limited_time'],
    default: 'standard'
  },
  specialFeatures: [{
    type: String,
    enum: ['animated', 'sound_effects', 'bonus_multiplier', 'guaranteed_rare', 'mystery_bonus']
  }],
  itemPool: [{
    itemId: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    weight: { type: Number, required: true, min: 0 }
  }],
  totalWeight: { type: Number, required: true, min: 0 },
  active: { type: Boolean, default: true },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
CaseSchema.index({ rarity: 1, active: 1 });
CaseSchema.index({ cost: 1 });
CaseSchema.index({ gameMode: 1, active: 1 });
CaseSchema.index({ specialFeatures: 1 });

export default mongoose.model<ICase & Document>('Case', CaseSchema);