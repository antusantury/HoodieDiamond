import ChanceAudit from '../models/ChanceAudit';

export class Logger {
  private static instance: Logger;

  private constructor() {}

  public static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  /**
   * Logs RNG generation events
   */
  public async logRNGGeneration(
    userId: string,
    randomValue: number,
    seed: string,
    context: any,
    adjustment: number
  ): Promise<void> {
    try {
      await ChanceAudit.create({
        user_id: userId,
        action_type: 'rng_generation',
        random_value: randomValue,
        seed_used: seed,
        context,
        adjustment_applied: adjustment,
        verified: false
      });
    } catch (error) {
      console.error('Failed to log RNG generation:', error);
    }
  }

  /**
   * Logs probability adjustments
   */
  public async logProbabilityAdjustment(
    userId: string,
    baseProbability: number,
    adjustedProbability: number,
    adjustmentFactor: number,
    reason: string,
    context: any
  ): Promise<void> {
    try {
      await ChanceAudit.create({
        user_id: userId,
        action_type: 'probability_adjustment',
        random_value: adjustedProbability,
        seed_used: 'adjustment',
        context: {
          ...context,
          baseProbability,
          adjustedProbability,
          adjustmentFactor,
          reason
        },
        adjustment_applied: adjustmentFactor,
        verified: true
      });
    } catch (error) {
      console.error('Failed to log probability adjustment:', error);
    }
  }

  /**
   * Logs outcome verification
   */
  public async logOutcomeVerification(
    userId: string,
    sessionId: string,
    verified: boolean,
    context: any
  ): Promise<void> {
    try {
      await ChanceAudit.create({
        user_id: userId,
        action_type: 'outcome_verification',
        random_value: verified ? 1 : 0,
        seed_used: sessionId,
        context,
        adjustment_applied: 0,
        verified
      });
    } catch (error) {
      console.error('Failed to log outcome verification:', error);
    }
  }

  /**
   * Logs security events
   */
  public logSecurityEvent(
    level: 'info' | 'warn' | 'error',
    message: string,
    data?: any
  ): void {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      data
    };

    switch (level) {
      case 'error':
        console.error(`[${timestamp}] SECURITY ERROR:`, message, data);
        break;
      case 'warn':
        console.warn(`[${timestamp}] SECURITY WARNING:`, message, data);
        break;
      default:
        console.log(`[${timestamp}] SECURITY INFO:`, message, data);
    }

    // In production, this would be sent to a security monitoring system
  }

  /**
   * Logs game events
   */
  public logGameEvent(
    userId: string,
    gameMode: string,
    event: string,
    data?: any
  ): void {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] GAME [${gameMode.toUpperCase()}] ${userId}: ${event}`, data);
  }

  /**
   * Logs system events
   */
  public logSystemEvent(
    level: 'info' | 'warn' | 'error',
    component: string,
    message: string,
    data?: any
  ): void {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] ${level.toUpperCase()} [${component}]: ${message}`;

    switch (level) {
      case 'error':
        console.error(logEntry, data);
        break;
      case 'warn':
        console.warn(logEntry, data);
        break;
      default:
        console.log(logEntry, data);
    }
  }
}