import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document {
  _id: string;
  username: string;
  email: string;
  password: string;
  balance: number;
  statistics: {
    totalGamesPlayed: number;
    totalWins: number;
    totalLosses: number;
    totalSpent: number;
    totalEarned: number;
    winRate: number;
    favoriteGameMode: string;
    lastGamePlayed: Date;
  };
  kyc_status: 'none' | 'pending' | 'approved' | 'rejected';
  kyc_submitted_at?: Date;
  payment_limits: {
    daily_deposit: number;
    daily_withdrawal: number;
    monthly_deposit: number;
    monthly_withdrawal: number;
  };
  risk_score: number;
  last_deposit_at?: Date;
  last_withdrawal_at?: Date;
  createdAt: Date;
  lastLogin: Date;
  isActive: boolean;
  role: 'user' | 'admin';
}

const UserSchema: Schema = new Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 50
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  balance: {
    type: Number,
    required: true,
    default: 1000,
    min: 0
  },
  statistics: {
    totalGamesPlayed: { type: Number, default: 0 },
    totalWins: { type: Number, default: 0 },
    totalLosses: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    totalEarned: { type: Number, default: 0 },
    winRate: { type: Number, default: 0 },
    favoriteGameMode: { type: String, default: '' },
    lastGamePlayed: { type: Date, default: null }
  },
  kyc_status: {
    type: String,
    enum: ['none', 'pending', 'approved', 'rejected'],
    default: 'none'
  },
  kyc_submitted_at: { type: Date },
  payment_limits: {
    daily_deposit: { type: Number, default: 1000 },
    daily_withdrawal: { type: Number, default: 500 },
    monthly_deposit: { type: Number, default: 10000 },
    monthly_withdrawal: { type: Number, default: 5000 }
  },
  risk_score: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  last_deposit_at: { type: Date },
  last_withdrawal_at: { type: Date },
  createdAt: {
    type: Date,
    default: Date.now
  },
  lastLogin: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  }
}, {
  timestamps: true
});

// Hash password before saving
UserSchema.pre<IUser>('save', async function(next) {
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error: any) {
    next(error);
  }
});

// Method to compare password
UserSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// Indexes for performance
UserSchema.index({ username: 1 });
UserSchema.index({ email: 1 });
UserSchema.index({ 'statistics.totalGamesPlayed': -1 });
UserSchema.index({ createdAt: -1 });
UserSchema.index({ kyc_status: 1 });
UserSchema.index({ risk_score: -1 });
UserSchema.index({ last_deposit_at: -1 });
UserSchema.index({ last_withdrawal_at: -1 });

export default mongoose.model<IUser>('User', UserSchema);