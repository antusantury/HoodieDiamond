import mongoose, { Schema, Document } from 'mongoose';

export interface IPaymentMethod extends Document {
  _id: string;
  user_id: string;
  type: 'stripe' | 'paypal' | 'ton' | 'bank_transfer' | 'crypto' | 'apple_pay' | 'google_pay' | 'venmo' | 'cash_app' | 'zelle';
  provider_payment_id: string; // Stripe payment method ID, PayPal billing agreement ID, etc.
  details: {
    // Stripe specific
    card_last4?: string;
    card_brand?: string;
    card_exp_month?: number;
    card_exp_year?: number;

    // PayPal specific
    paypal_email?: string;

    // TON specific
    ton_wallet_address?: string;

    // Bank transfer specific
    bank_name?: string;
    account_holder_name?: string;
    account_number?: string;
    routing_number?: string;
    iban?: string;
    swift_code?: string;

    // Crypto specific
    crypto_address?: string;
    crypto_network?: string;

    // Apple Pay/Google Pay specific
    device_account_id?: string;

    // Venmo/Cash App/Zelle specific
    mobile_number?: string;
    email?: string;
  };
  is_default: boolean;
  is_verified: boolean;
  verification_attempts: number;
  last_used_at?: Date;
  fees: {
    deposit_fee?: number;
    withdrawal_fee?: number;
    processing_time?: string; // e.g., "instant", "1-3 business days"
  };
  limits: {
    min_deposit?: number;
    max_deposit?: number;
    min_withdrawal?: number;
    max_withdrawal?: number;
    daily_limit?: number;
    monthly_limit?: number;
  };
  supported_currencies: string[];
  is_active: boolean;
  region_restrictions?: string[];
  created_at: Date;
  updated_at: Date;
}

const PaymentMethodSchema: Schema = new Schema({
  user_id: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'User'
  },
  type: {
    type: String,
    required: true,
    enum: ['stripe', 'paypal', 'ton', 'bank_transfer', 'crypto', 'apple_pay', 'google_pay', 'venmo', 'cash_app', 'zelle']
  },
  provider_payment_id: {
    type: String,
    required: true
  },
  details: {
    card_last4: { type: String },
    card_brand: { type: String },
    card_exp_month: { type: Number },
    card_exp_year: { type: Number },
    paypal_email: { type: String },
    ton_wallet_address: { type: String },
    bank_name: { type: String },
    account_holder_name: { type: String },
    account_number: { type: String },
    routing_number: { type: String },
    iban: { type: String },
    swift_code: { type: String },
    crypto_address: { type: String },
    crypto_network: { type: String },
    device_account_id: { type: String },
    mobile_number: { type: String },
    email: { type: String }
  },
  is_default: {
    type: Boolean,
    default: false
  },
  is_verified: {
    type: Boolean,
    default: false
  },
  verification_attempts: {
    type: Number,
    default: 0
  },
  last_used_at: { type: Date },
  fees: {
    deposit_fee: { type: Number, default: 0 },
    withdrawal_fee: { type: Number, default: 0 },
    processing_time: { type: String, default: 'instant' }
  },
  limits: {
    min_deposit: { type: Number },
    max_deposit: { type: Number },
    min_withdrawal: { type: Number },
    max_withdrawal: { type: Number },
    daily_limit: { type: Number },
    monthly_limit: { type: Number }
  },
  supported_currencies: [{ type: String }],
  is_active: { type: Boolean, default: true },
  region_restrictions: [{ type: String }]
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for performance
PaymentMethodSchema.index({ user_id: 1 });
PaymentMethodSchema.index({ user_id: 1, is_default: 1 });
PaymentMethodSchema.index({ provider_payment_id: 1 });
PaymentMethodSchema.index({ type: 1 });
PaymentMethodSchema.index({ is_active: 1 });
PaymentMethodSchema.index({ supported_currencies: 1 });
PaymentMethodSchema.index({ region_restrictions: 1 });

// Ensure only one default payment method per user
PaymentMethodSchema.pre('save', async function(next) {
  if (this.is_default) {
    await mongoose.model('PaymentMethod').updateMany(
      { user_id: this.user_id, _id: { $ne: this._id } },
      { is_default: false }
    );
  }
  next();
});

export default mongoose.model<IPaymentMethod>('PaymentMethod', PaymentMethodSchema);