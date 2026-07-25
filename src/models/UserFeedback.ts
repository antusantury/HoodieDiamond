import mongoose, { Schema, Document } from 'mongoose';

export interface IUserFeedback extends Document {
  _id: string;
  user_id: string;
  type: 'bug_report' | 'feature_request' | 'general_feedback' | 'rating' | 'complaint' | 'suggestion';
  category: 'gameplay' | 'ui_ux' | 'performance' | 'payment' | 'marketplace' | 'mobile' | 'other';
  title: string;
  description: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  rating?: number; // 1-5 stars
  attachments?: string[]; // URLs to uploaded files/images
  device_info?: {
    platform: string;
    os_version: string;
    app_version: string;
    device_model: string;
  };
  game_context?: {
    game_mode?: string;
    session_id?: string;
    current_balance?: number;
  };
  status: 'open' | 'in_review' | 'resolved' | 'closed' | 'duplicate';
  assigned_to?: string; // Admin user ID
  tags: string[];
  internal_notes?: string;
  resolution?: string;
  resolved_at?: Date;
  resolved_by?: string;
  upvotes: number;
  downvotes: number;
  user_votes: Map<string, 'up' | 'down'>; // user_id -> vote type
  created_at: Date;
  updated_at: Date;
}

const UserFeedbackSchema: Schema = new Schema({
  user_id: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'User'
  },
  type: {
    type: String,
    required: true,
    enum: ['bug_report', 'feature_request', 'general_feedback', 'rating', 'complaint', 'suggestion']
  },
  category: {
    type: String,
    required: true,
    enum: ['gameplay', 'ui_ux', 'performance', 'payment', 'marketplace', 'mobile', 'other']
  },
  title: {
    type: String,
    required: true,
    maxlength: 200
  },
  description: {
    type: String,
    required: true,
    maxlength: 2000
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical']
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent']
  },
  rating: {
    type: Number,
    min: 1,
    max: 5
  },
  attachments: [{ type: String }],
  device_info: {
    platform: { type: String },
    os_version: { type: String },
    app_version: { type: String },
    device_model: { type: String }
  },
  game_context: {
    game_mode: { type: String },
    session_id: { type: String },
    current_balance: { type: Number }
  },
  status: {
    type: String,
    required: true,
    enum: ['open', 'in_review', 'resolved', 'closed', 'duplicate'],
    default: 'open'
  },
  assigned_to: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  tags: [{ type: String }],
  internal_notes: { type: String },
  resolution: { type: String },
  resolved_at: { type: Date },
  resolved_by: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  upvotes: { type: Number, default: 0 },
  downvotes: { type: Number, default: 0 },
  user_votes: {
    type: Map,
    of: String,
    default: new Map()
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
UserFeedbackSchema.index({ user_id: 1, created_at: -1 });
UserFeedbackSchema.index({ type: 1, status: 1 });
UserFeedbackSchema.index({ category: 1, status: 1 });
UserFeedbackSchema.index({ status: 1, priority: -1, created_at: -1 });
UserFeedbackSchema.index({ assigned_to: 1, status: 1 });
UserFeedbackSchema.index({ tags: 1 });
UserFeedbackSchema.index({ upvotes: -1, downvotes: 1 });
UserFeedbackSchema.index({ rating: -1 });

export default mongoose.model<IUserFeedback>('UserFeedback', UserFeedbackSchema);