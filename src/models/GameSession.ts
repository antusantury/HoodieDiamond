import mongoose, { Schema, Document } from 'mongoose';
import { IGameSession } from '../types';

const GameSessionSchema: Schema = new Schema({
  user_id: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
  game_mode: {
    type: String,
    required: true,
    enum: ['slots', 'cases', 'contract', 'upgrade']
  },
  session_id: { type: String, required: true, unique: true },
  bet_amount: { type: Number, required: true, min: 0 },
  outcome: { type: Schema.Types.Mixed, required: true },
  random_seed: { type: String, required: true },
  client_seed: { type: String },
  adjusted_probability: { type: Number, required: true, min: 0, max: 1 },
  balance_before: { type: Number, required: true, min: 0 },
  balance_after: { type: Number, required: true, min: 0 },
  house_edge_applied: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
  ip_address: { type: String, required: true },
  user_agent: { type: String, required: true }
}, {
  timestamps: true
});

// Indexes for performance
GameSessionSchema.index({ user_id: 1, timestamp: -1 });
GameSessionSchema.index({ game_mode: 1, timestamp: -1 });
GameSessionSchema.index({ session_id: 1 }, { unique: true });

export default mongoose.model<IGameSession & Document>('GameSession', GameSessionSchema);