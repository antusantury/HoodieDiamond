export interface IUser {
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
  createdAt: Date;
  lastLogin: Date;
  isActive: boolean;
  role: 'user' | 'admin';
}

export interface IGameSession {
  _id: string;
  user_id: string;
  game_mode: 'slots' | 'cases' | 'contract' | 'upgrade';
  session_id: string;
  bet_amount: number;
  outcome: any;
  random_seed: string;
  client_seed?: string;
  adjusted_probability: number;
  balance_before: number;
  balance_after: number;
  house_edge_applied: number;
  timestamp: Date;
  ip_address: string;
  user_agent: string;
}

export interface IChanceAudit {
  _id: string;
  user_id: string;
  action_type: 'rng_generation' | 'probability_adjustment' | 'outcome_verification';
  random_value: number;
  seed_used: string;
  context: any;
  adjustment_applied: number;
  timestamp: Date;
  verified: boolean;
}

export interface IProbabilityConfiguration {
  _id: string;
  game_mode: string;
  version: number;
  base_probabilities: any;
  house_edge_target: number;
  adjustment_rules: any;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

export type GameMode = 'slots' | 'cases' | 'contract' | 'upgrade' | 'tournament' | 'seasonal' | 'limited_time';
export type CaseGameMode = 'standard' | 'premium' | 'tournament' | 'seasonal' | 'limited_time';

export interface RNGResult {
  value: number;
  seed: string;
  timestamp: Date;
}

export interface ProbabilityAdjustment {
  baseProbability: number;
  adjustedProbability: number;
  adjustmentFactor: number;
  reason: string;
}

export interface GameOutcome {
  success: boolean;
  payout?: number;
  itemWon?: any;
  item_value?: number;
  result?: any;
  multiplier?: number;
  reelPositions?: number[][];
  winLines?: number[];
  value_ratio?: number;
  adjustedProbability: number;
}

export interface ICase {
  _id: string;
  name: string;
  description: string;
  cost: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  gameMode: 'standard' | 'premium' | 'tournament' | 'seasonal' | 'limited_time';
  specialFeatures: Array<'animated' | 'sound_effects' | 'bonus_multiplier' | 'guaranteed_rare' | 'mystery_bonus'>;
  itemPool: Array<{
    itemId: string;
    weight: number;
  }>;
  totalWeight: number;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface IItem {
  _id: string;
  name: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  value: number;
  category: string;
  attributes?: any;
  image_url?: string;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface IUserInventory {
  _id: string;
  user_id: string;
  item_id: string;
  quantity: number;
  acquired_at: Date;
  source: 'case_opening' | 'contract_merge' | 'purchase' | 'reward' | 'admin_grant';
  source_session_id?: string;
  created_at: Date;
  updated_at: Date;
}

export interface CaseOpeningResult {
  caseId: string;
  itemWon: IItem;
  itemValue: number;
  rarity: string;
  sessionId: string;
  adjustedProbability: number;
}
export interface ITransactionHistory {
  _id: string;
  user_id: string;
  type: 'deposit' | 'withdrawal' | 'bet' | 'win' | 'item_purchase' | 'item_sale' | 'transfer' | 'admin_adjustment' | 'marketplace_fee';
  amount: number;
  balance_before: number;
  balance_after: number;
  description: string;
  reference_id?: string;
  reference_type?: 'game_session' | 'item' | 'user' | 'admin' | 'marketplace_listing';
  metadata?: any;
  ip_address: string;
  user_agent: string;
  created_at: Date;
}

export interface InventoryItem {
  item: IItem;
  quantity: number;
  acquired_at: Date;
  source: string;
}

export interface UserProfile {
  _id: string;
  username: string;
  email: string;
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
  createdAt: Date;
  lastLogin: Date;
  isActive: boolean;
  role: string;
}

export interface InventoryTransferRequest {
  fromUserId: string;
  toUserId: string;
  itemId: string;
  quantity: number;
}

export interface BalanceUpdateRequest {
  amount: number;
  type: 'add' | 'subtract';
  description: string;
  reference_id?: string;
  reference_type?: string;
}