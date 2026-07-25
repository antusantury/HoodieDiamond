import { GameMode, GameOutcome, ProbabilityAdjustment, ICase, IItem, CaseOpeningResult } from '../types';
import { RNGEngine } from './RNGEngine';
import { ProbabilityEngine } from './ProbabilityEngine';
import { AntiCheatSystem } from './AntiCheatSystem';
import GameSession from '../models/GameSession';
import ChanceAudit from '../models/ChanceAudit';
import Case from '../models/Case';
import Item from '../models/Item';
import UserInventory from '../models/UserInventory';

export class ChanceService {
  private static instance: ChanceService;
  private rngEngine: RNGEngine;
  private probabilityEngine: ProbabilityEngine;
  private antiCheatSystem: AntiCheatSystem;

  private constructor() {
    this.rngEngine = RNGEngine.getInstance();
    this.probabilityEngine = ProbabilityEngine.getInstance();
    this.antiCheatSystem = AntiCheatSystem.getInstance();
  }

  public static getInstance(): ChanceService {
    if (!ChanceService.instance) {
      ChanceService.instance = new ChanceService();
    }
    return ChanceService.instance;
  }

  /**
   * Initializes the chance service by loading configurations
   */
  public async initialize(): Promise<void> {
    await this.probabilityEngine.loadConfigurations();
    console.log('ChanceService initialized successfully');
  }

  /**
   * Generates a random outcome for a game mode with balance adjustments
   */
  public async generateGameOutcome(
    userId: string,
    gameMode: GameMode,
    betAmount: number,
    userBalance: number,
    ipAddress: string,
    userAgent: string,
    clientSeed?: string,
    additionalData?: any
  ): Promise<GameOutcome & { sessionId: string; adjustedProbability: number }> {
    // Anti-cheat check
    const cheatCheck = await this.antiCheatSystem.checkSuspiciousActivity(
      userId, gameMode, betAmount, ipAddress
    );

    if (!cheatCheck.allowed) {
      throw new Error(`Action blocked: ${cheatCheck.warnings.join(', ')}`);
    }

    // Generate RNG
    const rngResult = this.rngEngine.generateRandom();

    // Get base probability
    const baseProbabilities = this.probabilityEngine.getBaseProbabilities(gameMode);
    const baseProbability = this.getBaseProbabilityForMode(gameMode, baseProbabilities);

    // For contract mode, set item count from additional data
    if (gameMode === 'contract' && additionalData?.itemCount) {
      baseProbabilities.itemCount = additionalData.itemCount;
    }

    // Apply balance-based adjustments
    const adjustment = this.probabilityEngine.calculateAdjustedProbability(
      baseProbability, userBalance, gameMode
    );

    // Determine outcome
    const outcome = rngResult.value < adjustment.adjustedProbability;

    // Calculate payout/result based on game mode
    const gameResult = this.calculateGameResult(gameMode, outcome, betAmount, baseProbabilities);

    // Create session ID
    const sessionId = this.generateSessionId();

    // Log audit trail
    await this.logAuditTrail({
      user_id: userId,
      action_type: 'rng_generation',
      random_value: rngResult.value,
      seed_used: rngResult.seed,
      context: {
        gameMode,
        betAmount,
        userBalance,
        baseProbability,
        adjustedProbability: adjustment.adjustedProbability,
        outcome: gameResult
      },
      adjustment_applied: adjustment.adjustmentFactor,
      verified: false
    });

    // Calculate new balance
    const balanceChange = this.calculateBalanceChange(gameMode, gameResult, betAmount);
    const newBalance = userBalance + balanceChange;

    // Save game session
    await this.saveGameSession({
      user_id: userId,
      game_mode: gameMode,
      session_id: sessionId,
      bet_amount: betAmount,
      outcome: gameResult,
      random_seed: rngResult.seed,
      client_seed: clientSeed,
      adjusted_probability: adjustment.adjustedProbability,
      balance_before: userBalance,
      balance_after: newBalance,
      house_edge_applied: this.probabilityEngine.getHouseEdge(gameMode),
      timestamp: new Date(),
      ip_address: ipAddress,
      user_agent: userAgent
    });

    return {
      success: outcome,
      ...gameResult,
      sessionId,
      adjustedProbability: adjustment.adjustedProbability
    };
  }

  /**
   * Gets base probability for specific game mode
   */
  private getBaseProbabilityForMode(gameMode: GameMode, baseProbabilities: any): number {
    switch (gameMode) {
      case 'slots':
        return baseProbabilities.winProbability || 0.4;
      case 'cases':
        return baseProbabilities.dropRate || 0.5;
      case 'contract':
        return baseProbabilities.upProbability || 0.33;
      case 'upgrade':
        return baseProbabilities.successRate || 0.2;
      default:
        return 0.5;
    }
  }

  /**
   * Calculates game-specific result
   */
  private calculateGameResult(
    gameMode: GameMode,
    outcome: boolean,
    betAmount: number,
    baseProbabilities: any
  ): any {
    switch (gameMode) {
      case 'slots':
        return this.calculateSlotsResult(outcome, betAmount, baseProbabilities);
      case 'cases':
        return this.calculateCasesResult(outcome, betAmount, baseProbabilities);
      case 'contract':
        return this.calculateContractResult(outcome, baseProbabilities);
      case 'upgrade':
        return this.calculateUpgradeResult(outcome, baseProbabilities);
      default:
        return { result: outcome };
    }
  }

  /**
   * Generates reel positions using Chance System RNG instead of Math.random
   */
  private generateReelPositions(): number[][] {
    const reels = [];
    const rngEngine = RNGEngine.getInstance();

    for (let i = 0; i < 4; i++) {
      const reel = [];
      for (let j = 0; j < 3; j++) {
        // Use RNG engine for each symbol position
        const rngResult = rngEngine.generateRandomInt(0, 9);
        reel.push(rngResult.intValue);
      }
      reels.push(reel);
    }
    return reels;
  }

  private calculateSlotsResult(outcome: boolean, betAmount: number, baseProbabilities: any): any {
    // Generate reel positions (4 reels, 3 rows each)
    const reelPositions = this.generateReelPositions();

    // Calculate payout based on payline combinations
    const payout = this.calculateSlotPayout(reelPositions, betAmount, baseProbabilities);

    return {
      payout,
      reelPositions,
      winLines: payout > 0 ? this.getWinningLines(reelPositions) : []
    };
  }

  private calculateCasesResult(outcome: boolean, betAmount: number, baseProbabilities: any): any {
    if (!outcome) return { itemWon: null, item_value: 0 };

    // Use weighted random selection from case item pool
    const caseData = baseProbabilities.caseData;
    if (!caseData || !caseData.itemPool) {
      throw new Error('Case data not configured properly');
    }

    const selectedItem = this.selectWeightedItem(caseData.itemPool);

    return {
      itemWon: selectedItem,
      item_value: selectedItem.value
    };
  }

  /**
   * Selects an item using weighted random selection with Chance System RNG
   */
  private selectWeightedItem(itemPool: Array<{ itemId: string; weight: number }>): IItem {
    const rngEngine = RNGEngine.getInstance();
    const rngResult = rngEngine.generateWeightedRandom(
      itemPool.map(poolItem => ({ value: poolItem.itemId, weight: poolItem.weight }))
    );

    // In a real implementation, you'd fetch the item from database
    // For now, return a mock item based on the selected ID
    return this.getMockItemById(rngResult.result as string);
  }

  /**
   * Mock item retrieval - in production, this would query the database
   */
  private getMockItemById(itemId: string): IItem {
    // Mock items with different rarities and values
    const mockItems: Record<string, IItem> = {
      'common_1': {
        _id: 'common_1',
        name: 'Basic Hoodie',
        description: 'A simple hoodie',
        rarity: 'common',
        value: 50,
        category: 'clothing',
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      'rare_1': {
        _id: 'rare_1',
        name: 'Designer Hoodie',
        description: 'A stylish designer hoodie',
        rarity: 'rare',
        value: 200,
        category: 'clothing',
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      'epic_1': {
        _id: 'epic_1',
        name: 'Limited Edition Hoodie',
        description: 'Rare limited edition piece',
        rarity: 'epic',
        value: 800,
        category: 'clothing',
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      'legendary_1': {
        _id: 'legendary_1',
        name: 'Diamond Hoodie',
        description: 'The ultimate diamond-encrusted hoodie',
        rarity: 'legendary',
        value: 5000,
        category: 'clothing',
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      }
    };

    return mockItems[itemId] || mockItems['common_1'];
  }

  private calculateContractResult(outcome: boolean, baseProbabilities: any): any {
    // Get item count from base probabilities (should be set by the calling method)
    const itemCount = baseProbabilities.itemCount || 3;

    // Get probability table for this item count
    const probTable = this.getContractProbabilityTable(itemCount);

    // Use RNG to determine outcome based on probabilities
    const rngEngine = RNGEngine.getInstance();
    const rngResult = rngEngine.generateRandom();
    const randomValue = rngResult.value;

    let outcomeType: 'down' | 'same' | 'up';
    let cumulativeProb = 0;

    if (randomValue < probTable.down) {
      outcomeType = 'down';
      cumulativeProb = probTable.down;
    } else if (randomValue < probTable.down + probTable.same) {
      outcomeType = 'same';
      cumulativeProb = probTable.down + probTable.same;
    } else {
      outcomeType = 'up';
      cumulativeProb = 1.0;
    }

    return {
      result: outcomeType,
      item_count: itemCount,
      probabilities: probTable,
      random_value: randomValue,
      expected_multiplier: probTable.expectedMultiplier
    };
  }

  /**
   * Gets contract probability table based on item count
   */
  private getContractProbabilityTable(itemCount: number): any {
    const tables: Record<number, any> = {
      3: { down: 0.45, same: 0.30, up: 0.25, expectedMultiplier: 0.95 },
      4: { down: 0.42, same: 0.28, up: 0.30, expectedMultiplier: 0.98 },
      5: { down: 0.40, same: 0.25, up: 0.35, expectedMultiplier: 1.00 },
      6: { down: 0.38, same: 0.22, up: 0.40, expectedMultiplier: 1.02 },
      7: { down: 0.36, same: 0.20, up: 0.44, expectedMultiplier: 1.04 },
      8: { down: 0.34, same: 0.18, up: 0.48, expectedMultiplier: 1.06 },
      9: { down: 0.32, same: 0.16, up: 0.52, expectedMultiplier: 1.08 },
      10: { down: 0.30, same: 0.15, up: 0.55, expectedMultiplier: 1.10 }
    };

    return tables[itemCount] || tables[3]; // Default to 3 items
  }

  /**
   * Executes upgrade attempt with proper validation and inventory management
   */
  public async executeUpgradeAttempt(
    userId: string,
    inputItemId: string,
    targetItemId: string,
    userBalance: number,
    ipAddress: string,
    userAgent: string,
    clientSeed?: string
  ): Promise<any> {
    // Validate items exist and user owns input item
    const inputItem = await this.validateUpgradeItems(userId, inputItemId, targetItemId);
    const targetItem = await Item.findById(targetItemId);
    if (!targetItem) {
      throw new Error('Target item not found');
    }

    // Calculate success probability based on value ratio
    const valueRatio = inputItem.value / targetItem.value;
    const successProbability = Math.min(0.75, Math.max(0.05, valueRatio));

    // Calculate upgrade cost: 10% of input value + 1 TON
    const upgradeCost = (inputItem.value * 0.1) + 1;

    if (userBalance < upgradeCost) {
      throw new Error('Insufficient balance for upgrade cost');
    }

    // Anti-cheat check
    const cheatCheck = await this.antiCheatSystem.checkSuspiciousActivity(
      userId, 'upgrade', upgradeCost, ipAddress
    );

    if (!cheatCheck.allowed) {
      throw new Error(`Action blocked: ${cheatCheck.warnings.join(', ')}`);
    }

    // Generate RNG outcome using Chance System
    const rngResult = this.rngEngine.generateRandom();

    // Apply balance-based adjustments to success probability
    const adjustment = this.probabilityEngine.calculateAdjustedProbability(
      successProbability, userBalance, 'upgrade'
    );

    const success = rngResult.value < adjustment.adjustedProbability;

    // Create session ID
    const sessionId = this.generateSessionId();

    // Calculate new balance (cost always deducted)
    const newBalance = userBalance - upgradeCost;

    // Process inventory changes
    await this.processUpgradeInventoryChanges(
      userId, inputItemId, targetItemId, success, sessionId
    );

    // Log audit trail
    await this.logAuditTrail({
      user_id: userId,
      action_type: 'rng_generation',
      random_value: rngResult.value,
      seed_used: rngResult.seed,
      context: {
        gameMode: 'upgrade',
        inputItemId,
        targetItemId,
        inputValue: inputItem.value,
        targetValue: targetItem.value,
        valueRatio,
        baseSuccessProbability: successProbability,
        adjustedSuccessProbability: adjustment.adjustedProbability,
        upgradeCost,
        success,
        outcome: success ? 'success' : 'failure'
      },
      adjustment_applied: adjustment.adjustmentFactor,
      verified: false
    });

    // Save game session
    await this.saveGameSession({
      user_id: userId,
      game_mode: 'upgrade',
      session_id: sessionId,
      bet_amount: upgradeCost,
      outcome: {
        inputItemId,
        targetItemId,
        inputItem,
        targetItem,
        success,
        valueRatio,
        upgradeCost
      },
      random_seed: rngResult.seed,
      client_seed: clientSeed,
      adjusted_probability: adjustment.adjustedProbability,
      balance_before: userBalance,
      balance_after: newBalance,
      house_edge_applied: this.probabilityEngine.getHouseEdge('upgrade'),
      timestamp: new Date(),
      ip_address: ipAddress,
      user_agent: userAgent
    });

    return {
      sessionId,
      inputItem,
      targetItem,
      success,
      valueRatio,
      upgradeCost,
      adjustedProbability: adjustment.adjustedProbability,
      newBalance
    };
  }

  /**
   * Validates upgrade items exist and user owns input item
   */
  private async validateUpgradeItems(userId: string, inputItemId: string, targetItemId: string): Promise<IItem> {
    // Check if input item exists and user owns it
    const inventoryEntry = await UserInventory.findOne({
      user_id: userId,
      item_id: inputItemId,
      quantity: { $gt: 0 }
    });

    if (!inventoryEntry) {
      throw new Error('Input item not found in inventory or insufficient quantity');
    }

    // Get input item details
    const inputItem = await Item.findById(inputItemId);
    if (!inputItem) {
      throw new Error('Input item not found');
    }

    // Get target item details
    const targetItem = await Item.findById(targetItemId);
    if (!targetItem) {
      throw new Error('Target item not found');
    }

    // Validate upgrade eligibility: target value must be higher than input value
    if (targetItem.value <= inputItem.value) {
      throw new Error('Target item value must be higher than input item value');
    }

    return inputItem.toObject() as IItem;
  }

  /**
   * Processes inventory changes for upgrade attempt
   */
  private async processUpgradeInventoryChanges(
    userId: string,
    inputItemId: string,
    targetItemId: string,
    success: boolean,
    sessionId: string
  ): Promise<void> {
    // Always consume input item
    const inputInventory = await UserInventory.findOne({
      user_id: userId,
      item_id: inputItemId
    });

    if (inputInventory) {
      inputInventory.quantity -= 1;
      if (inputInventory.quantity <= 0) {
        await UserInventory.deleteOne({ _id: inputInventory._id });
      } else {
        inputInventory.updated_at = new Date();
        await inputInventory.save();
      }
    }

    // Add target item to inventory only on success
    if (success) {
      await this.addItemToInventory(userId, targetItemId, sessionId);
    }
  }

  private calculateUpgradeResult(outcome: boolean, baseProbabilities: any): any {
    return {
      success: outcome,
      value_ratio: baseProbabilities.valueRatio || 2
    };
  }


  /**
   * Calculates payout for slot game based on reel positions and paylines
   */
  private calculateSlotPayout(reelPositions: number[][], betAmount: number, baseProbabilities: any): number {
    const symbols = baseProbabilities.symbols || [
      { id: 0, name: 'Cherry', payout: [0, 2, 5, 10] },    // 3.5% house edge
      { id: 1, name: 'Lemon', payout: [0, 0, 3, 6] },
      { id: 2, name: 'Orange', payout: [0, 0, 4, 8] },
      { id: 3, name: 'Plum', payout: [0, 0, 5, 10] },
      { id: 4, name: 'Bell', payout: [0, 0, 8, 15] },
      { id: 5, name: 'Bar', payout: [0, 0, 10, 20] },
      { id: 6, name: 'Double Bar', payout: [0, 0, 15, 30] },
      { id: 7, name: 'Triple Bar', payout: [0, 0, 20, 40] },
      { id: 8, name: 'Seven', payout: [0, 0, 50, 100] },
      { id: 9, name: 'Diamond', payout: [0, 0, 0, 200] }   // Jackpot symbol
    ];

    let totalPayout = 0;
    const paylines = this.getPaylines();

    for (const payline of paylines) {
      const lineSymbols = payline.map(([reel, row]) => reelPositions[reel][row]);
      const payout = this.evaluatePayline(lineSymbols, symbols);
      totalPayout += payout * betAmount;
    }

    return totalPayout;
  }

  /**
   * Gets paylines for 4-reel slot machine
   */
  private getPaylines(): number[][][] {
    // Standard paylines for 4 reels, 3 rows
    return [
      [[0,0], [1,0], [2,0], [3,0]], // Top line
      [[0,1], [1,1], [2,1], [3,1]], // Middle line
      [[0,2], [1,2], [2,2], [3,2]], // Bottom line
      [[0,0], [1,1], [2,0], [3,1]], // V shape
      [[0,2], [1,1], [2,2], [3,1]]  // Inverted V
    ];
  }

  /**
   * Evaluates a single payline for winning combinations
   */
  private evaluatePayline(lineSymbols: number[], symbols: any[]): number {
    if (lineSymbols.length === 0) return 0;

    const firstSymbol = lineSymbols[0];
    let matchCount = 1;

    // Count consecutive matching symbols from left
    for (let i = 1; i < lineSymbols.length; i++) {
      if (lineSymbols[i] === firstSymbol) {
        matchCount++;
      } else {
        break;
      }
    }

    // Find symbol payout table
    const symbol = symbols.find(s => s.id === firstSymbol);
    if (!symbol || matchCount < 3) return 0; // Need at least 3 matching symbols

    return symbol.payout[matchCount - 1] || 0;
  }

  /**
   * Gets winning lines for display purposes
   */
  private getWinningLines(reelPositions: number[][]): number[] {
    const winningLines: number[] = [];
    const paylines = this.getPaylines();
    const symbols = [
      { id: 0, name: 'Cherry', payout: [0, 2, 5, 10] },
      { id: 1, name: 'Lemon', payout: [0, 0, 3, 6] },
      { id: 2, name: 'Orange', payout: [0, 0, 4, 8] },
      { id: 3, name: 'Plum', payout: [0, 0, 5, 10] },
      { id: 4, name: 'Bell', payout: [0, 0, 8, 15] },
      { id: 5, name: 'Bar', payout: [0, 0, 10, 20] },
      { id: 6, name: 'Double Bar', payout: [0, 0, 15, 30] },
      { id: 7, name: 'Triple Bar', payout: [0, 0, 20, 40] },
      { id: 8, name: 'Seven', payout: [0, 0, 50, 100] },
      { id: 9, name: 'Diamond', payout: [0, 0, 0, 200] }
    ];

    paylines.forEach((payline, index) => {
      const lineSymbols = payline.map(([reel, row]) => reelPositions[reel][row]);
      if (this.evaluatePayline(lineSymbols, symbols) > 0) {
        winningLines.push(index);
      }
    });

    return winningLines;
  }

  /**
   * Calculates balance change based on game result
   */
  private calculateBalanceChange(gameMode: GameMode, gameResult: any, betAmount: number): number {
    switch (gameMode) {
      case 'slots':
        return gameResult.payout - betAmount;
      case 'cases':
        return gameResult.item_value - betAmount;
      case 'contract':
        // Contract logic would be more complex in real implementation
        return gameResult.result === 'up' ? betAmount * 0.5 : -betAmount;
      case 'upgrade':
        return gameResult.success ? -betAmount : -betAmount; // Upgrade always costs
      default:
        return -betAmount;
    }
  }

  /**
   * Generates unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Logs audit trail
   */
  private async logAuditTrail(auditData: any): Promise<void> {
    try {
      const audit = new ChanceAudit(auditData);
      await audit.save();
    } catch (error) {
      console.error('Failed to log audit trail:', error);
      // Don't throw - audit failure shouldn't break game flow
    }
  }

  /**
   * Saves game session
   */
  private async saveGameSession(sessionData: any): Promise<void> {
    try {
      const session = new GameSession(sessionData);
      await session.save();
    } catch (error) {
      console.error('Failed to save game session:', error);
      throw error; // This is critical for game integrity
    }
  }

  /**
   * Executes contract merge with item validation and value calculation
   */
  public async executeContractMerge(
    userId: string,
    itemIds: string[],
    userBalance: number,
    ipAddress: string,
    userAgent: string,
    clientSeed?: string
  ): Promise<any> {
    // Validate item count
    if (itemIds.length < 3 || itemIds.length > 10) {
      throw new Error('Contract merge requires 3-10 items');
    }

    // Validate item ownership and get item data
    const items = await this.validateContractItems(userId, itemIds);
    if (items.length !== itemIds.length) {
      throw new Error('Some items not found in inventory or not owned by user');
    }

    // Calculate value ranges
    const values = items.map(item => item.value);
    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);
    const avgValue = values.reduce((sum, val) => sum + val, 0) / values.length;

    // Anti-cheat check
    const cheatCheck = await this.antiCheatSystem.checkSuspiciousActivity(
      userId, 'contract', 0, ipAddress // No bet amount for contracts
    );

    if (!cheatCheck.allowed) {
      throw new Error(`Action blocked: ${cheatCheck.warnings.join(', ')}`);
    }

    // Generate outcome using Chance System
    const result = await this.generateGameOutcome(
      userId,
      'contract',
      0, // No bet amount
      userBalance,
      ipAddress,
      userAgent,
      clientSeed,
      { itemCount: itemIds.length, itemValues: values }
    );

    // Calculate new item value based on outcome
    const newItemValue = this.calculateContractItemValue(
      result.result, minValue, maxValue, avgValue
    );

    // Create new item
    const newItem = await this.createContractResultItem(newItemValue, items);

    // Update inventory: consume input items, add new item
    await this.processContractInventoryChanges(userId, itemIds, newItem._id, result.sessionId);

    return {
      ...result,
      inputItems: items,
      resultItem: newItem,
      valueChange: newItemValue - avgValue,
      outcome: result.result
    };
  }

  /**
   * Validates that user owns all items and they exist
   */
  private async validateContractItems(userId: string, itemIds: string[]): Promise<IItem[]> {
    const items: IItem[] = [];

    for (const itemId of itemIds) {
      // Check inventory ownership
      const inventoryEntry = await UserInventory.findOne({
        user_id: userId,
        item_id: itemId,
        quantity: { $gt: 0 }
      });

      if (!inventoryEntry) {
        throw new Error(`Item ${itemId} not found in user inventory`);
      }

      // Get item details
      const item = await Item.findById(itemId);
      if (!item) {
        throw new Error(`Item ${itemId} not found`);
      }

      items.push(item.toObject() as IItem);
    }

    return items;
  }

  /**
   * Calculates new item value based on contract outcome
   */
  private calculateContractItemValue(
    outcome: any,
    minValue: number,
    maxValue: number,
    avgValue: number
  ): number {
    const rngEngine = RNGEngine.getInstance();

    switch (outcome.result) {
      case 'down':
        // Random value between min and avg
        const downRng = rngEngine.generateRandom();
        return minValue + (downRng.value * (avgValue - minValue));

      case 'same':
        // Random value within ±10% of avg
        const sameRng = rngEngine.generateRandom();
        const range = avgValue * 0.1;
        return avgValue + (sameRng.value * 2 * range) - range;

      case 'up':
        // Random value between avg and max
        const upRng = rngEngine.generateRandom();
        return avgValue + (upRng.value * (maxValue - avgValue));

      default:
        return avgValue;
    }
  }

  /**
   * Creates a new item as result of contract merge
   */
  private async createContractResultItem(value: number, inputItems: IItem[]): Promise<IItem> {
    // Determine rarity based on value (simplified logic)
    let rarity: string;
    if (value >= 5000) rarity = 'legendary';
    else if (value >= 800) rarity = 'epic';
    else if (value >= 200) rarity = 'rare';
    else rarity = 'common';

    // Create new item
    const newItem = new Item({
      name: `Contract Item (${rarity})`,
      description: `Created from contract merge of ${inputItems.length} items`,
      rarity,
      value: Math.round(value * 100) / 100, // Round to 2 decimal places
      category: 'contract',
      active: true,
      created_at: new Date(),
      updated_at: new Date()
    });

    await newItem.save();
    return newItem.toObject() as IItem;
  }

  /**
   * Processes inventory changes for contract merge
   */
  private async processContractInventoryChanges(
    userId: string,
    inputItemIds: string[],
    newItemId: string,
    sessionId: string
  ): Promise<void> {
    // Consume input items
    for (const itemId of inputItemIds) {
      const inventoryEntry = await UserInventory.findOne({
        user_id: userId,
        item_id: itemId
      });

      if (inventoryEntry) {
        inventoryEntry.quantity -= 1;
        if (inventoryEntry.quantity <= 0) {
          await UserInventory.deleteOne({ _id: inventoryEntry._id });
        } else {
          inventoryEntry.updated_at = new Date();
          await inventoryEntry.save();
        }
      }
    }

    // Add new item to inventory
    await this.addItemToInventory(userId, newItemId, sessionId);
  }

  /**
   * Opens a case with roulette-style mechanics using Chance System
   */
  public async openCase(
    userId: string,
    caseId: string,
    userBalance: number,
    ipAddress: string,
    userAgent: string,
    clientSeed?: string
  ): Promise<CaseOpeningResult> {
    // Fetch case data
    const caseData = await Case.findById(caseId).populate('itemPool.itemId');
    if (!caseData || !caseData.active) {
      throw new Error('Case not found or inactive');
    }

    // Check balance
    if (userBalance < caseData.cost) {
      throw new Error('Insufficient balance for case opening');
    }

    // Anti-cheat check
    const cheatCheck = await this.antiCheatSystem.checkSuspiciousActivity(
      userId, 'cases', caseData.cost, ipAddress
    );

    if (!cheatCheck.allowed) {
      throw new Error(`Action blocked: ${cheatCheck.warnings.join(', ')}`);
    }

    // Generate RNG for item selection
    const rngResult = this.rngEngine.generateRandom();

    // Get base probabilities for cases
    const baseProbabilities = this.probabilityEngine.getBaseProbabilities('cases');

    // Apply balance-based adjustments
    const adjustment = this.probabilityEngine.calculateAdjustedProbability(
      baseProbabilities.dropRate || 0.5, userBalance, 'cases'
    );

    // Select item using weighted random selection
    const selectedItem = await this.selectItemFromCase(caseData, rngResult);

    // Create session ID
    const sessionId = this.generateSessionId();

    // Calculate new balance (cost deducted, no winnings added for cases)
    const newBalance = userBalance - caseData.cost;

    // Log audit trail
    await this.logAuditTrail({
      user_id: userId,
      action_type: 'rng_generation',
      random_value: rngResult.value,
      seed_used: rngResult.seed,
      context: {
        gameMode: 'cases',
        caseId,
        caseCost: caseData.cost,
        selectedItem: selectedItem._id,
        itemValue: selectedItem.value,
        userBalance,
        adjustedProbability: adjustment.adjustedProbability
      },
      adjustment_applied: adjustment.adjustmentFactor,
      verified: false
    });

    // Save game session
    await this.saveGameSession({
      user_id: userId,
      game_mode: 'cases',
      session_id: sessionId,
      bet_amount: caseData.cost,
      outcome: {
        caseId,
        itemWon: selectedItem,
        itemValue: selectedItem.value,
        rarity: selectedItem.rarity
      },
      random_seed: rngResult.seed,
      client_seed: clientSeed,
      adjusted_probability: adjustment.adjustedProbability,
      balance_before: userBalance,
      balance_after: newBalance,
      house_edge_applied: this.probabilityEngine.getHouseEdge('cases'),
      timestamp: new Date(),
      ip_address: ipAddress,
      user_agent: userAgent
    });

    // Add item to user inventory
    await this.addItemToInventory(userId, selectedItem._id, sessionId);

    return {
      caseId,
      itemWon: selectedItem,
      itemValue: selectedItem.value,
      rarity: selectedItem.rarity,
      sessionId,
      adjustedProbability: adjustment.adjustedProbability
    };
  }

  /**
   * Selects an item from case using weighted random selection
   */
  private async selectItemFromCase(caseData: any, rngResult: any): Promise<IItem> {
    const totalWeight = caseData.totalWeight || caseData.itemPool.reduce((sum: number, item: any) => sum + item.weight, 0);
    const target = rngResult.value * totalWeight;

    let cumulativeWeight = 0;
    for (const poolItem of caseData.itemPool) {
      cumulativeWeight += poolItem.weight;
      if (target < cumulativeWeight) {
        // Fetch the actual item from database
        const item = await Item.findById(poolItem.itemId);
        if (!item) throw new Error('Item not found in case pool');
        return item.toObject() as IItem;
      }
    }

    // Fallback to first item
    const fallbackItem = await Item.findById(caseData.itemPool[0].itemId);
    if (!fallbackItem) throw new Error('No valid items in case pool');
    return fallbackItem.toObject() as IItem;
  }

  /**
   * Adds won item to user inventory
   */
  private async addItemToInventory(userId: string, itemId: string, sessionId: string): Promise<void> {
    try {
      // Check if user already has this item
      const existingInventory = await UserInventory.findOne({ user_id: userId, item_id: itemId });

      if (existingInventory) {
        // Increment quantity
        existingInventory.quantity += 1;
        existingInventory.updated_at = new Date();
        await existingInventory.save();
      } else {
        // Create new inventory entry
        const inventory = new UserInventory({
          user_id: userId,
          item_id: itemId,
          quantity: 1,
          acquired_at: new Date(),
          source: 'case_opening',
          source_session_id: sessionId
        });
        await inventory.save();
      }
    } catch (error) {
      console.error('Failed to add item to inventory:', error);
      throw error;
    }
  }

  /**
   * Generates provably fair seed
   */
  public generateProvablyFairSeed(clientNonce?: string): { serverSeedHash: string; nonce: string } {
    return this.rngEngine.generateProvablyFairSeed(clientNonce);
  }

  /**
   * Verifies provably fair outcome
   */
  public verifyProvablyFair(serverSeed: string, clientSeed: string, nonce: string): boolean {
    return this.rngEngine.verifyProvablyFair(serverSeed, clientSeed, nonce);
  }

  /**
   * Gets current probability tables (for transparency)
   */
  public getProbabilityTables(gameMode?: GameMode): any {
    if (gameMode) {
      return {
        gameMode,
        baseProbabilities: this.probabilityEngine.getBaseProbabilities(gameMode),
        houseEdge: this.probabilityEngine.getHouseEdge(gameMode)
      };
    }

    const modes: GameMode[] = ['slots', 'cases', 'contract', 'upgrade'];
    const tables: any = {};

    for (const mode of modes) {
      try {
        tables[mode] = {
          baseProbabilities: this.probabilityEngine.getBaseProbabilities(mode),
          houseEdge: this.probabilityEngine.getHouseEdge(mode)
        };
      } catch (error) {
        tables[mode] = { error: 'Configuration not found' };
      }
    }

    return tables;
  }
}