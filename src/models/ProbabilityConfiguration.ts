import mongoose, { Schema, Document } from 'mongoose';
import { IProbabilityConfiguration } from '../types';

const ProbabilityConfigurationSchema: Schema = new Schema({
  game_mode: { type: String, required: true },
  version: { type: Number, required: true, default: 1 },
  base_probabilities: { type: Schema.Types.Mixed, required: true },
  house_edge_target: { type: Number, required: true, min: 0, max: 1 },
  adjustment_rules: { type: Schema.Types.Mixed, required: true },
  active: { type: Boolean, default: true },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Ensure only one active configuration per game mode
ProbabilityConfigurationSchema.index({ game_mode: 1, active: 1 }, { unique: true, partialFilterExpression: { active: true } });
ProbabilityConfigurationSchema.index({ game_mode: 1, version: -1 });

export default mongoose.model<IProbabilityConfiguration & Document>('ProbabilityConfiguration', ProbabilityConfigurationSchema);