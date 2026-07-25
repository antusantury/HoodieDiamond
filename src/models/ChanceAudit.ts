import mongoose, { Schema, Document } from 'mongoose';
import { IChanceAudit } from '../types';

const ChanceAuditSchema: Schema = new Schema({
  user_id: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
  action_type: {
    type: String,
    required: true,
    enum: ['rng_generation', 'probability_adjustment', 'outcome_verification']
  },
  random_value: { type: Number, required: true, min: 0, max: 1 },
  seed_used: { type: String, required: true },
  context: { type: Schema.Types.Mixed, required: true },
  adjustment_applied: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
  verified: { type: Boolean, default: false }
}, {
  timestamps: true
});

// Indexes for performance and auditing
ChanceAuditSchema.index({ user_id: 1, timestamp: -1 });
ChanceAuditSchema.index({ action_type: 1, timestamp: -1 });
ChanceAuditSchema.index({ verified: 1, timestamp: -1 });

// TTL index for retention (7 years)
ChanceAuditSchema.index({ createdAt: 1 }, {
  expireAfterSeconds: 7 * 365 * 24 * 60 * 60
});

export default mongoose.model<IChanceAudit & Document>('ChanceAudit', ChanceAuditSchema);