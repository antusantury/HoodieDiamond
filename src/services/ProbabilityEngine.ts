import { GameMode, ProbabilityAdjustment } from '../types';
import ProbabilityConfiguration from '../models/ProbabilityConfiguration';

export class ProbabilityEngine {
  private static instance: ProbabilityEngine;
  private configurations: Map<GameMode, any> = new Map();

  private constructor() {}

  public static getInstance(): ProbabilityEngine {
    if (!ProbabilityEngine.instance) {
      ProbabilityEngine.instance = new ProbabilityEngine();
    }
    return ProbabilityEngine.instance;
  }

  /**
   * Loads probability configurations from database
   */
  public async loadConfigurations(): Promise<void> {
    try {
      const configs = await ProbabilityConfiguration.find({ active: true });

      for (const config of configs) {
        this.configurations.set(config.game_mode as GameMode, config);
      }

      console.log(`Loaded ${configs.length} probability configurations`);
    } catch (error) {
      console.error('Failed to load probability configurations:', error);
      throw error;
    }
  }

  /**
   * Gets base probabilities for a game mode
   */
  public getBaseProbabilities(gameMode: GameMode): any {
    const config = this.configurations.get(gameMode);
    if (!config) {
      throw new Error(`No configuration found for game mode: ${gameMode}`);
    }
    return config.base_probabilities;
  }

  /**
   * Calculates house edge for a game mode
   */
  public getHouseEdge(gameMode: GameMode): number {
    const config = this.configurations.get(gameMode);
    return config?.house_edge_target || 0;
  }

  /**
   * Applies dynamic probability adjustments based on user balance
   */
  public calculateAdjustedProbability(
    baseProbability: number,
    userBalance: number,
    gameMode: GameMode
  ): ProbabilityAdjustment {
    let adjustment = 0;
    let reason = 'standard';

    // Balance-based adjustments
    if (userBalance > 500) {
      // Profit draining: reduce win probabilities
      const reduction = Math.min(0.15, (userBalance - 500) * 0.001);
      adjustment = -reduction;
      reason = 'high_balance_drain';
    } else if (userBalance < 50) {
      // Recovery allowance: increase win probabilities
      const boost = Math.min(0.08, (50 - userBalance) * 0.002);
      adjustment = boost;
      reason = 'low_balance_recovery';
    }

    // Game mode sensitivity
    const sensitivity = this.getGameModeSensitivity(gameMode);
    const finalAdjustment = adjustment * sensitivity;

    const adjustedProbability = Math.max(0.01, Math.min(0.99, baseProbability * (1 + finalAdjustment)));

    return {
      baseProbability,
      adjustedProbability,
      adjustmentFactor: finalAdjustment,
      reason
    };
  }

  /**
   * Gets sensitivity factor for game mode adjustments
   */
  private getGameModeSensitivity(gameMode: GameMode): number {
    const sensitivities: Record<GameMode, number> = {
      'slots': 1.0,
      'cases': 0.8,
      'contract': 0.6,
      'upgrade': 1.2,
      'tournament': 0.9,
      'seasonal': 0.7,
      'limited_time': 1.1
    };

    return sensitivities[gameMode] || 1.0;
  }

  /**
   * Calculates expected value for a game mode
   */
  public calculateExpectedValue(gameMode: GameMode, betAmount: number, adjustedProbability: number): number {
    const houseEdge = this.getHouseEdge(gameMode);
    const winAmount = this.getWinAmount(gameMode, betAmount);

    // Expected value = (probability of win * win amount) - (probability of loss * bet amount)
    const expectedValue = (adjustedProbability * winAmount) - ((1 - adjustedProbability) * betAmount);

    return expectedValue;
  }

  /**
   * Gets win amount for different game modes (simplified)
   */
  private getWinAmount(gameMode: GameMode, betAmount: number): number {
    // This is a simplified calculation - in reality, this would be more complex
    // based on specific game mechanics
    const multipliers: Record<GameMode, number> = {
      'slots': 2.0,        // Average payout multiplier
      'cases': 1.5,        // Case value vs cost
      'contract': 1.8,     // Contract outcome expectations
      'upgrade': 0.5,      // Upgrade success rates
      'tournament': 3.0,   // Higher stakes tournaments
      'seasonal': 2.5,     // Seasonal event rewards
      'limited_time': 4.0  // Limited time special events
    };

    return betAmount * (multipliers[gameMode] || 1.0);
  }

  /**
   * Validates that current house edge is within acceptable range
   */
  public validateHouseEdge(gameMode: GameMode, currentEdge: number): boolean {
    const targetEdge = this.getHouseEdge(gameMode);
    const tolerance = 0.02; // 2% tolerance

    return Math.abs(currentEdge - targetEdge) <= tolerance;
  }

  /**
   * Updates probability configuration (admin function)
   */
  public async updateConfiguration(
    gameMode: GameMode,
    newConfig: Partial<any>
  ): Promise<void> {
    try {
      // Deactivate current configuration
      await ProbabilityConfiguration.updateMany(
        { game_mode: gameMode, active: true },
        { active: false }
      );

      // Create new configuration
      const config = new ProbabilityConfiguration({
        game_mode: gameMode,
        ...newConfig,
        version: Date.now(), // Simple versioning
        active: true
      });

      await config.save();

      // Reload configurations
      await this.loadConfigurations();

      console.log(`Updated configuration for ${gameMode}`);
    } catch (error) {
      console.error(`Failed to update configuration for ${gameMode}:`, error);
      throw error;
    }
  }
}