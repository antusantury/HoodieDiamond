import { Server, Socket } from 'socket.io';
import { AuthenticatedSocket, SOCKET_EVENTS, SlotSpinEvent, SlotSpinResult, CaseOpeningEvent, CaseOpeningResult, ContractMergeEvent, UpgradeAttemptEvent, BalanceUpdateEvent, InventoryUpdateEvent, UserPresenceEvent, RoomPresenceEvent, ChatMessageEvent, NotificationEvent } from '../types/socket';
import { authenticateSocket, validateSocketBalance, updateSocketBalance } from '../middleware/socketAuth';
import { gameActionRateLimit, chatRateLimit, roomOperationRateLimit, presenceRateLimit } from '../middleware/socketRateLimit';
import { ChanceService } from './ChanceService';
import { UserService } from './UserService';
import { InventoryService } from './InventoryService';
import { Logger } from '../utils/logger';

const logger = Logger.getInstance();

export class SocketService {
  private static instance: SocketService;
  private io: Server;
  private chanceService: ChanceService;
  private userService: UserService;
  private inventoryService: InventoryService;
  private userPresence: Map<string, UserPresenceEvent> = new Map();
  private roomUsers: Map<string, Set<string>> = new Map();

  private constructor(io: Server) {
    this.io = io;
    this.chanceService = ChanceService.getInstance();
    this.userService = UserService.getInstance();
    this.inventoryService = InventoryService.getInstance();
    this.setupSocketHandlers();
  }

  public static getInstance(io?: Server): SocketService {
    if (!SocketService.instance && io) {
      SocketService.instance = new SocketService(io);
    }
    return SocketService.instance;
  }

  private setupSocketHandlers(): void {
    this.io.use(authenticateSocket);

    this.io.on('connection', (socket: AuthenticatedSocket) => {
      logger.logSystemEvent('info', 'SocketService', 'User connected', {
        userId: socket.userId,
        socketId: socket.id
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        this.handleUserDisconnect(socket);
      });

      // Game Events
      socket.on(SOCKET_EVENTS.SLOT_SPIN, (data: SlotSpinEvent) => this.handleSlotSpin(socket, data));
      socket.on(SOCKET_EVENTS.CASE_OPEN, (data: CaseOpeningEvent) => this.handleCaseOpening(socket, data));
      socket.on(SOCKET_EVENTS.CONTRACT_MERGE, (data: ContractMergeEvent) => this.handleContractMerge(socket, data));
      socket.on(SOCKET_EVENTS.UPGRADE_ATTEMPT, (data: UpgradeAttemptEvent) => this.handleUpgradeAttempt(socket, data));

      // Presence Events
      socket.on(SOCKET_EVENTS.USER_PRESENCE, () => this.handleUserPresence(socket));

      // Room Management
      socket.on(SOCKET_EVENTS.JOIN_ROOM, (data) => this.handleJoinRoom(socket, data));
      socket.on(SOCKET_EVENTS.LEAVE_ROOM, (data) => this.handleLeaveRoom(socket, data));
      socket.on(SOCKET_EVENTS.CREATE_ROOM, (data) => this.handleCreateRoom(socket, data));

      // Chat
      socket.on(SOCKET_EVENTS.CHAT_MESSAGE, (data: ChatMessageEvent) => this.handleChatMessage(socket, data));

      // Error handling
      socket.on('error', (error) => {
        logger.logSystemEvent('error', 'SocketService', 'Socket error', { error, userId: socket.userId });
      });
    });
  }

  // Game Event Handlers
  private async handleSlotSpin(socket: AuthenticatedSocket, data: SlotSpinEvent): Promise<void> {
    try {
      // Rate limiting
      await new Promise<void>((resolve, reject) => {
        gameActionRateLimit(socket, (err?: Error) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Validate balance
      if (!validateSocketBalance(data.betAmount, socket)) return;

      // Generate game outcome
      const result = await this.chanceService.generateGameOutcome(
        socket.userId!,
        'slots',
        data.betAmount,
        socket.balance!,
        socket.handshake.address,
        socket.handshake.headers['user-agent'] || '',
        data.clientSeed
      );

      // Update user balance
      await this.updateUserBalance(socket.userId!, (result as any).balance_after);

      // Emit result to user
      const slotResult: SlotSpinResult = {
        success: result.success,
        payout: result.payout || 0,
        reelPositions: result.reelPositions || [],
        winLines: result.winLines || [],
        balance: (result as any).balance_after,
        sessionId: result.sessionId
      };

      socket.emit(SOCKET_EVENTS.SLOT_RESULT, slotResult);

      // Broadcast balance update
      this.broadcastBalanceUpdate(socket.userId!, (result as any).balance_after, ((result as any).balance_before > (result as any).balance_after) ? 'game_loss' : 'game_win', result.sessionId);

      // Update socket balance
      await updateSocketBalance(socket);

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Slot spin error', { error, userId: socket.userId });
      socket.emit(SOCKET_EVENTS.ERROR, {
        code: 'SLOT_SPIN_FAILED',
        message: 'Failed to process slot spin',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  private async handleCaseOpening(socket: AuthenticatedSocket, data: CaseOpeningEvent): Promise<void> {
    try {
      // Rate limiting
      await new Promise<void>((resolve, reject) => {
        gameActionRateLimit(socket, (err?: Error) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Validate balance
      if (!validateSocketBalance(data.betAmount, socket)) return;

      // Open case
      const result = await this.chanceService.openCase(
        socket.userId!,
        data.caseId,
        socket.balance!,
        socket.handshake.address,
        socket.handshake.headers['user-agent'] || '',
        undefined // clientSeed not used for cases
      );

      // Update user balance
      await this.updateUserBalance(socket.userId!, result.itemValue - data.betAmount);

      // Emit result to user
      const caseResult: CaseOpeningResult = {
        caseId: result.caseId,
        itemWon: {
          id: (result.itemWon as any)._id || (result.itemWon as any).id,
          name: result.itemWon.name,
          rarity: result.itemWon.rarity,
          value: result.itemWon.value
        },
        balance: socket.balance! - data.betAmount + result.itemValue,
        sessionId: result.sessionId
      };

      socket.emit(SOCKET_EVENTS.CASE_RESULT, caseResult);

      // Broadcast balance and inventory updates
      this.broadcastBalanceUpdate(socket.userId!, caseResult.balance, 'game_win', result.sessionId);
      this.broadcastInventoryUpdate(socket.userId!, result.itemWon._id, 1, 'case_opening', result.sessionId);

      // Update socket balance
      await updateSocketBalance(socket);

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Case opening error', { error, userId: socket.userId });
      socket.emit(SOCKET_EVENTS.ERROR, {
        code: 'CASE_OPENING_FAILED',
        message: 'Failed to open case',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  private async handleContractMerge(socket: AuthenticatedSocket, data: ContractMergeEvent): Promise<void> {
    try {
      // Rate limiting
      await new Promise<void>((resolve, reject) => {
        gameActionRateLimit(socket, (err?: Error) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Execute contract merge
      const result = await this.chanceService.executeContractMerge(
        socket.userId!,
        data.itemIds,
        socket.balance!,
        socket.handshake.address,
        socket.handshake.headers['user-agent'] || '',
        undefined
      );

      // Emit result to user
      socket.emit(SOCKET_EVENTS.CONTRACT_RESULT, {
        success: true,
        newItem: result.resultItem,
        balance: socket.balance!, // Balance unchanged for contracts
        sessionId: result.sessionId
      });

      // Broadcast inventory updates (consume input items, add new item)
      for (const itemId of data.itemIds) {
        this.broadcastInventoryUpdate(socket.userId!, itemId, -1, 'contract_merge', result.sessionId);
      }
      this.broadcastInventoryUpdate(socket.userId!, result.resultItem._id, 1, 'contract_merge', result.sessionId);

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Contract merge error', { error, userId: socket.userId });
      socket.emit(SOCKET_EVENTS.ERROR, {
        code: 'CONTRACT_MERGE_FAILED',
        message: 'Failed to execute contract merge',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  private async handleUpgradeAttempt(socket: AuthenticatedSocket, data: UpgradeAttemptEvent): Promise<void> {
    try {
      // Rate limiting
      await new Promise<void>((resolve, reject) => {
        gameActionRateLimit(socket, (err?: Error) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Validate balance
      if (!validateSocketBalance(data.betAmount, socket)) return;

      // Execute upgrade attempt
      const result = await this.chanceService.executeUpgradeAttempt(
        socket.userId!,
        data.itemId,
        '', // targetItemId not used in current implementation
        socket.balance!,
        socket.handshake.address,
        socket.handshake.headers['user-agent'] || '',
        undefined
      );

      // Update user balance
      await this.updateUserBalance(socket.userId!, result.newBalance);

      // Emit result to user
      socket.emit(SOCKET_EVENTS.UPGRADE_RESULT, {
        success: result.success,
        itemResult: result.success ? 'upgraded' : 'destroyed', // Simplified
        newItem: result.success ? result.inputItem : undefined,
        balance: result.newBalance,
        sessionId: result.sessionId
      });

      // Broadcast balance update
      this.broadcastBalanceUpdate(socket.userId!, result.newBalance, 'game_loss', result.sessionId);

      // Update socket balance
      await updateSocketBalance(socket);

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Upgrade attempt error', { error, userId: socket.userId });
      socket.emit(SOCKET_EVENTS.ERROR, {
        code: 'UPGRADE_ATTEMPT_FAILED',
        message: 'Failed to execute upgrade attempt',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Presence and Room Management
  private handleUserPresence(socket: AuthenticatedSocket): void {
    try {
      const presence: UserPresenceEvent = {
        userId: socket.userId!,
        username: socket.username!,
        status: 'online',
        lastSeen: new Date(),
        currentRoom: Array.from(socket.rooms).find(room => room.startsWith('room:'))
      };

      this.userPresence.set(socket.userId!, presence);

      // Broadcast presence update
      socket.broadcast.emit(SOCKET_EVENTS.USER_PRESENCE, presence);

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Presence update error', { error, userId: socket.userId });
    }
  }

  private handleUserDisconnect(socket: AuthenticatedSocket): void {
    try {
      // Update presence to offline
      if (socket.userId) {
        const presence: UserPresenceEvent = {
          userId: socket.userId,
          username: socket.username || 'Unknown',
          status: 'offline',
          lastSeen: new Date(),
          currentRoom: undefined
        };

        this.userPresence.set(socket.userId, presence);
        socket.broadcast.emit(SOCKET_EVENTS.USER_PRESENCE, presence);

        // Leave all rooms
        for (const room of socket.rooms) {
          if (room.startsWith('room:')) {
            this.handleLeaveRoom(socket, { roomId: room.replace('room:', '') });
          }
        }
      }

      logger.logSystemEvent('info', 'SocketService', 'User disconnected', { userId: socket.userId });

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Disconnect error', { error, userId: socket.userId });
    }
  }

  private handleJoinRoom(socket: AuthenticatedSocket, data: { roomId: string; password?: string }): void {
    try {
      const roomId = `room:${data.roomId}`;

      // Check if room exists and is accessible
      if (!this.roomUsers.has(roomId)) {
        socket.emit(SOCKET_EVENTS.ERROR, {
          code: 'ROOM_NOT_FOUND',
          message: 'Room not found'
        });
        return;
      }

      socket.join(roomId);

      // Update room user count
      const roomUsers = this.roomUsers.get(roomId)!;
      roomUsers.add(socket.userId!);

      // Broadcast room presence
      const presence: RoomPresenceEvent = {
        roomId: data.roomId,
        userId: socket.userId!,
        action: 'join',
        userCount: roomUsers.size
      };

      this.io.to(roomId).emit(SOCKET_EVENTS.ROOM_PRESENCE, presence);

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Join room error', { error, userId: socket.userId });
      socket.emit(SOCKET_EVENTS.ERROR, {
        code: 'JOIN_ROOM_FAILED',
        message: 'Failed to join room'
      });
    }
  }

  private handleLeaveRoom(socket: AuthenticatedSocket, data: { roomId: string }): void {
    try {
      const roomId = `room:${data.roomId}`;

      socket.leave(roomId);

      // Update room user count
      const roomUsers = this.roomUsers.get(roomId);
      if (roomUsers) {
        roomUsers.delete(socket.userId!);

        // Broadcast room presence
        const presence: RoomPresenceEvent = {
          roomId: data.roomId,
          userId: socket.userId!,
          action: 'leave',
          userCount: roomUsers.size
        };

        this.io.to(roomId).emit(SOCKET_EVENTS.ROOM_PRESENCE, presence);

        // Remove empty rooms
        if (roomUsers.size === 0) {
          this.roomUsers.delete(roomId);
        }
      }

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Leave room error', { error, userId: socket.userId });
    }
  }

  private handleCreateRoom(socket: AuthenticatedSocket, data: any): void {
    try {
      const roomId = `room:${data.roomId}`;

      if (this.roomUsers.has(roomId)) {
        socket.emit(SOCKET_EVENTS.ERROR, {
          code: 'ROOM_EXISTS',
          message: 'Room already exists'
        });
        return;
      }

      this.roomUsers.set(roomId, new Set([socket.userId!]));
      socket.join(roomId);

      socket.emit(SOCKET_EVENTS.ROOM_INFO, {
        id: data.roomId,
        name: data.name,
        type: data.type,
        userCount: 1,
        maxUsers: data.maxUsers,
        createdBy: socket.userId,
        createdAt: new Date(),
        settings: data.settings
      });

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Create room error', { error, userId: socket.userId });
      socket.emit(SOCKET_EVENTS.ERROR, {
        code: 'CREATE_ROOM_FAILED',
        message: 'Failed to create room'
      });
    }
  }

  // Chat Functionality
  private handleChatMessage(socket: AuthenticatedSocket, data: ChatMessageEvent): void {
    try {
      // Rate limiting
      chatRateLimit(socket, () => {
        const message = {
          id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          userId: socket.userId!,
          username: socket.username!,
          message: data.message,
          timestamp: new Date(),
          type: data.type,
          roomId: data.roomId
        };

        // Send to appropriate recipients
        if (data.type === 'global') {
          this.io.emit(SOCKET_EVENTS.CHAT_MESSAGE_RECEIVED, message);
        } else if (data.type === 'room' && data.roomId) {
          this.io.to(`room:${data.roomId}`).emit(SOCKET_EVENTS.CHAT_MESSAGE_RECEIVED, message);
        } else if (data.type === 'private' && data.recipientId) {
          this.io.to(`user:${data.recipientId}`).emit(SOCKET_EVENTS.CHAT_MESSAGE_RECEIVED, message);
          socket.emit(SOCKET_EVENTS.CHAT_MESSAGE_RECEIVED, message); // Also send to sender
        }
      });

    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Chat message error', { error, userId: socket.userId });
      socket.emit(SOCKET_EVENTS.ERROR, {
        code: 'CHAT_MESSAGE_FAILED',
        message: 'Failed to send chat message'
      });
    }
  }

  // Broadcast Methods
  private broadcastBalanceUpdate(userId: string, newBalance: number, reason: string, sessionId?: string): void {
    const update: BalanceUpdateEvent = {
      userId,
      newBalance,
      change: 0, // Would need to calculate from previous balance
      reason: reason as any,
      sessionId
    };

    // Send to user
    this.io.to(`user:${userId}`).emit(SOCKET_EVENTS.BALANCE_UPDATE, update);
  }

  private broadcastInventoryUpdate(userId: string, itemId: string, quantity: number, reason: string, sessionId?: string): void {
    const update: InventoryUpdateEvent = {
      userId,
      itemId,
      quantity,
      change: quantity,
      reason: reason as any,
      sessionId
    };

    // Send to user
    this.io.to(`user:${userId}`).emit(SOCKET_EVENTS.INVENTORY_UPDATE, update);
  }

  // Utility Methods
  private async updateUserBalance(userId: string, newBalance: number): Promise<void> {
    try {
      // Get current balance first
      const user = await UserService.getUserProfile(userId);
      if (!user) return;

      const balanceDiff = newBalance - user.balance;
      if (balanceDiff === 0) return;

      await UserService.updateBalance(userId, {
        type: balanceDiff > 0 ? 'add' : 'subtract',
        amount: Math.abs(balanceDiff),
        description: 'Socket game update',
        reference_type: 'game_session'
      }, '127.0.0.1', 'Socket.io');
    } catch (error) {
      logger.logSystemEvent('error', 'SocketService', 'Balance update error', { error, userId });
    }
  }

  // Public methods for external use
  public broadcastNotification(notification: NotificationEvent): void {
    this.io.to(`user:${notification.userId}`).emit(SOCKET_EVENTS.NOTIFICATION, notification);
  }

  public getUserPresence(userId: string): UserPresenceEvent | undefined {
    return this.userPresence.get(userId);
  }

  public getRoomUsers(roomId: string): string[] {
    const roomUsers = this.roomUsers.get(`room:${roomId}`);
    return roomUsers ? Array.from(roomUsers) : [];
  }
}