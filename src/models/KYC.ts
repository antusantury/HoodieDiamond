import mongoose, { Schema, Document } from 'mongoose';

export interface IKYC extends Document {
  _id: string;
  user_id: string;
  status: 'pending' | 'approved' | 'rejected' | 'under_review';
  documents: {
    id_front?: string; // File path or URL
    id_back?: string;
    proof_of_address?: string;
    selfie?: string;
  };
  personal_info: {
    first_name: string;
    last_name: string;
    date_of_birth: Date;
    nationality: string;
    address: {
      street: string;
      city: string;
      state: string;
      postal_code: string;
      country: string;
    };
  };
  verification_data: {
    provider: string; // e.g., 'sumsub', 'veriff', 'manual'
    provider_id?: string;
    risk_score?: number;
    rejection_reason?: string;
  };
  submitted_at: Date;
  reviewed_at?: Date;
  reviewed_by?: string; // Admin user ID
  created_at: Date;
  updated_at: Date;
}

const KYCSchema: Schema = new Schema({
  user_id: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    unique: true
  },
  status: {
    type: String,
    required: true,
    enum: ['pending', 'approved', 'rejected', 'under_review'],
    default: 'pending'
  },
  documents: {
    id_front: { type: String },
    id_back: { type: String },
    proof_of_address: { type: String },
    selfie: { type: String }
  },
  personal_info: {
    first_name: { type: String, required: true },
    last_name: { type: String, required: true },
    date_of_birth: { type: Date, required: true },
    nationality: { type: String, required: true },
    address: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String },
      postal_code: { type: String, required: true },
      country: { type: String, required: true }
    }
  },
  verification_data: {
    provider: { type: String, required: true },
    provider_id: { type: String },
    risk_score: { type: Number },
    rejection_reason: { type: String }
  },
  submitted_at: {
    type: Date,
    default: Date.now
  },
  reviewed_at: { type: Date },
  reviewed_by: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
KYCSchema.index({ user_id: 1 });
KYCSchema.index({ status: 1 });
KYCSchema.index({ 'verification_data.provider': 1 });
KYCSchema.index({ submitted_at: -1 });

export default mongoose.model<IKYC>('KYC', KYCSchema);