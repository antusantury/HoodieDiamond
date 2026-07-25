// Socket.io event types and interfaces for real-time features
import { Socket } from 'socket.io';

export interface AuthenticatedSocket extends Socket {
  userId?: string;
  username?: string;
  balance?: number;
}

// Game Events
export interface SlotSpinEvent {
  betAmount: number;
  clientSeed?: string;
}

export interface SlotSpinResult {
  success: boolean;
  payout: number;
  reelPositions: number[][];
  winLines: number[];
  balance: number;
  sessionId: string;
}

export interface CaseOpeningEvent {
  caseId: string;
  betAmount: number;
}

export interface CaseOpeningResult {
  caseId: string;
  itemWon: {
    id: string;
    name: string;
    rarity: string;
    value: number;
  };
  balance: number;
  sessionId: string;
}

export interface ContractMergeEvent {
  itemIds: string[];
  betAmount: number;
}

export interface ContractMergeResult {
  success: boolean;
  newItem?: {
    id: string;
    name: string;
    rarity: string;
    value: number;
  };
  balance: number;
  sessionId: string;
}

export interface UpgradeAttemptEvent {
  itemId: string;
  betAmount: number;
}

export interface UpgradeAttemptResult {
  success: boolean;
  itemResult: 'destroyed' | 'downgraded' | 'kept' | 'upgraded';
  newItem?: {
    id: string;
    name: string;
    rarity: string;
    value: number;
  };
  balance: number;
  sessionId: string;
}

// Balance and Inventory Events
export interface BalanceUpdateEvent {
  userId: string;
  newBalance: number;
  change: number;
  reason: 'game_win' | 'game_loss' | 'purchase' | 'transfer' | 'admin_adjustment';
  sessionId?: string;
}

export interface InventoryUpdateEvent {
  userId: string;
  itemId: string;
  quantity: number;
  change: number;
  reason: 'case_opening' | 'contract_merge' | 'upgrade' | 'purchase' | 'transfer' | 'admin_grant';
  sessionId?: string;
}

// User Presence Events
export interface UserPresenceEvent {
  userId: string;
  username: string;
  status: 'online' | 'offline' | 'away';
  lastSeen: Date;
  currentRoom?: string;
}

export interface RoomPresenceEvent {
  roomId: string;
  userId: string;
  action: 'join' | 'leave';
  userCount: number;
}

// Chat Events
export interface ChatMessageEvent {
  roomId?: string;
  message: string;
  timestamp: Date;
  type: 'global' | 'room' | 'private';
  recipientId?: string;
}

export interface ChatMessageResult {
  id: string;
  userId: string;
  username: string;
  roomId?: string;
  message: string;
  timestamp: Date;
  type: 'global' | 'room' | 'private';
}

// Notification Events
export interface NotificationEvent {
  id: string;
  userId: string;
  type: 'game_result' | 'achievement' | 'system' | 'friend_request' | 'trade_offer';
  title: string;
  message: string;
  data?: any;
  timestamp: Date;
  read: boolean;
}

// Room Management
export interface JoinRoomEvent {
  roomId: string;
  password?: string;
}

export interface LeaveRoomEvent {
  roomId: string;
}

export interface CreateRoomEvent {
  roomId: string;
  name: string;
  type: 'public' | 'private' | 'game_session';
  maxUsers?: number;
  password?: string;
  settings?: any;
}

export interface RoomInfo {
  id: string;
  name: string;
  type: 'public' | 'private' | 'game_session';
  userCount: number;
  maxUsers?: number;
  createdBy: string;
  createdAt: Date;
  settings?: any;
}

// Error Events
export interface SocketErrorEvent {
  code: string;
  message: string;
  details?: any;
}

// Rate Limiting
export interface RateLimitEvent {
  action: string;
  limit: number;
  remaining: number;
  resetTime: Date;
}

// Socket Event Names
export const SOCKET_EVENTS = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  AUTHENTICATE: 'authenticate',
  AUTHENTICATED: 'authenticated',

  // Game Events
  SLOT_SPIN: 'slot:spin',
  SLOT_RESULT: 'slot:result',
  CASE_OPEN: 'case:open',
  CASE_RESULT: 'case:result',
  CONTRACT_MERGE: 'contract:merge',
  CONTRACT_RESULT: 'contract:result',
  UPGRADE_ATTEMPT: 'upgrade:attempt',
  UPGRADE_RESULT: 'upgrade:result',

  // Balance & Inventory
  BALANCE_UPDATE: 'balance:update',
  INVENTORY_UPDATE: 'inventory:update',

  // Presence
  USER_PRESENCE: 'user:presence',
  ROOM_PRESENCE: 'room:presence',

  // Chat
  CHAT_MESSAGE: 'chat:message',
  CHAT_MESSAGE_RECEIVED: 'chat:message:received',

  // Notifications
  NOTIFICATION: 'notification',

  // Room Management
  JOIN_ROOM: 'room:join',
  LEAVE_ROOM: 'room:leave',
  CREATE_ROOM: 'room:create',
  ROOM_INFO: 'room:info',
  ROOM_LIST: 'room:list',

  // Errors & Rate Limiting
  ERROR: 'error',
  RATE_LIMIT: 'rate_limit',

  // Admin Events
  ADMIN_BROADCAST: 'admin:broadcast',
  ADMIN_KICK: 'admin:kick',
} as const;

export type SocketEventName = typeof SOCKET_EVENTS[keyof typeof SOCKET_EVENTS];