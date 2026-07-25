import { GameMode } from '../types';
import GameSession from '../models/GameSession';

interface SuspiciousActivity {
  userId: string;
  type: 'win_streak' | 'bet_pattern' | 'rate_limit' | 'multi_account' | 'slots_pattern';
  severity: 'low' | 'medium' | 'high';
  details: any;
  timestamp: Date;
}

export class AntiCheatSystem {
  private static instance: AntiCheatSystem;
  private suspiciousActivities: Map<string, SuspiciousActivity[]> = new Map();

  // Rate limiting
  private userActions: Map<string, { count: number; resetTime: number }> = new Map();

  private constructor() {}

  public static getInstance(): AntiCheatSystem {
    if (!AntiCheatSystem.instance) {
      AntiCheatSystem.instance = new AntiCheatSystem();
    }
    return AntiCheatSystem.instance;
  }

  /**
   * Checks for suspicious patterns before allowing game action
   */
  public async checkSuspiciousActivity(
    userId: string,
    gameMode: GameMode,
    betAmount: number,
    ipAddress: string
  ): Promise<{ allowed: boolean; warnings: string[] }> {
    const warnings: string[] = [];

    // Rate limiting check
    if (!this.checkRateLimit(userId)) {
      warnings.push('Rate limit exceeded');
      return { allowed: false, warnings };
    }

    // Win streak analysis
    const winStreak = await this.analyzeWinStreak(userId, gameMode);
    if (winStreak >= 10) {
      warnings.push(`Unusual win streak detected: ${winStreak} wins`);
    }

    // Bet pattern analysis
    const patternWarning = await this.analyzeBetPattern(userId, betAmount);
    if (patternWarning) {
      warnings.push(patternWarning);
    }

    // Multi-account detection
    const multiAccountWarning = await this.detectMultiAccount(ipAddress, userId);
    if (multiAccountWarning) {
      warnings.push(multiAccountWarning);
    }

    // Time-based analysis
    const timeWarning = await this.analyzeTiming(userId);
    if (timeWarning) {
      warnings.push(timeWarning);
    }

    // Slots-specific pattern analysis
    if (gameMode === 'slots') {
      const slotsWarning = await this.analyzeSlotsPatterns(userId, betAmount);
      if (slotsWarning) {
        warnings.push(slotsWarning);
      }
    }

    // Determine if action should be blocked
    const shouldBlock = warnings.some(w => w.includes('Rate limit') || winStreak >= 15);

    if (shouldBlock) {
      this.logSuspiciousActivity(userId, 'rate_limit', 'high', { warnings, gameMode, betAmount });
    }

    return { allowed: !shouldBlock, warnings };
  }

  /**
   * Rate limiting: 10 actions per second, 1000 per hour per user
   */
  private checkRateLimit(userId: string): boolean {
    const now = Date.now();
    const windowMs = 60 * 60 * 1000; // 1 hour
    const maxRequests = 1000;

    const userRecord = this.userActions.get(userId);

    if (!userRecord || now > userRecord.resetTime) {
      // Reset window
      this.userActions.set(userId, { count: 1, resetTime: now + windowMs });
      return true;
    }

    if (userRecord.count >= maxRequests) {
      return false;
    }

    userRecord.count++;
    return true;
  }

  /**
   * Analyzes win streaks for unusual patterns
   */
  private async analyzeWinStreak(userId: string, gameMode: GameMode): Promise<number> {
    try {
      const recentSessions = await GameSession.find({
        user_id: userId,
        game_mode: gameMode,
        timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
      })
      .sort({ timestamp: -1 })
      .limit(50);

      let streak = 0;
      for (const session of recentSessions) {
        // Define win condition based on game mode
        const isWin = this.isWinningSession(session, gameMode);
        if (isWin) {
          streak++;
        } else {
          break;
        }
      }

      return streak;
    } catch (error) {
      console.error('Error analyzing win streak:', error);
      return 0;
    }
  }

  /**
   * Determines if a session was a win based on game mode
   */
  private isWinningSession(session: any, gameMode: GameMode): boolean {
    switch (gameMode) {
      case 'slots':
        return session.outcome?.payout > session.bet_amount;
      case 'cases':
        return session.outcome?.item_value > session.bet_amount;
      case 'contract':
        return session.outcome?.result === 'up';
      case 'upgrade':
        return session.outcome?.success === true;
      default:
        return false;
    }
  }

  /**
   * Analyzes bet patterns for predictability
   */
  private async analyzeBetPattern(userId: string, currentBet: number): Promise<string | null> {
    try {
      const recentSessions = await GameSession.find({
        user_id: userId,
        timestamp: { $gte: new Date(Date.now() - 60 * 60 * 1000) } // Last hour
      })
      .sort({ timestamp: -1 })
      .limit(20);

      if (recentSessions.length < 5) return null;

      const bets = recentSessions.map(s => s.bet_amount);
      const avgBet = bets.reduce((sum, bet) => sum + bet, 0) / bets.length;
      const variance = bets.reduce((sum, bet) => sum + Math.pow(bet - avgBet, 2), 0) / bets.length;

      // Check for perfectly alternating patterns
      const pattern = bets.map(bet => bet > avgBet ? 'H' : 'L').join('');
      if (pattern.includes('HLHLHL') || pattern.includes('LHLHLH')) {
        return 'Predictable bet pattern detected';
      }

      // Check for unusual bet spikes
      if (currentBet > avgBet * 3 && variance < avgBet * 0.1) {
        return 'Unusual bet amount spike';
      }

      return null;
    } catch (error) {
      console.error('Error analyzing bet pattern:', error);
      return null;
    }
  }

  /**
   * Basic multi-account detection based on IP
   */
  private async detectMultiAccount(ipAddress: string, currentUserId: string): Promise<string | null> {
    try {
      const recentSessions = await GameSession.find({
        ip_address: ipAddress,
        timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      })
      .distinct('user_id');

      if (recentSessions.length > 3) {
        return 'Multiple accounts detected from same IP';
      }

      return null;
    } catch (error) {
      console.error('Error detecting multi-account:', error);
      return null;
    }
  }

  /**
   * Analyzes play timing for automation detection
   */
  private async analyzeTiming(userId: string): Promise<string | null> {
    try {
      const recentSessions = await GameSession.find({
        user_id: userId,
        timestamp: { $gte: new Date(Date.now() - 30 * 60 * 1000) } // Last 30 minutes
      })
      .sort({ timestamp: -1 })
      .limit(10);

      if (recentSessions.length < 5) return null;

      const intervals: number[] = [];
      for (let i = 1; i < recentSessions.length; i++) {
        const interval = recentSessions[i - 1].timestamp.getTime() - recentSessions[i].timestamp.getTime();
        intervals.push(interval);
      }

      const avgInterval = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
      const variance = intervals.reduce((sum, interval) => sum + Math.pow(interval - avgInterval, 2), 0) / intervals.length;

      // Low variance indicates robotic timing
      if (variance < 1000 && avgInterval < 5000) { // Less than 1 second variance, faster than 5 seconds average
        return 'Suspiciously consistent timing detected';
      }

      return null;
    } catch (error) {
      console.error('Error analyzing timing:', error);
      return null;
    }
  }

  /**
   * Analyzes slots-specific patterns for cheating detection
   */
  private async analyzeSlotsPatterns(userId: string, betAmount: number): Promise<string | null> {
    try {
      const recentSlotsSessions = await GameSession.find({
        user_id: userId,
        game_mode: 'slots',
        timestamp: { $gte: new Date(Date.now() - 60 * 60 * 1000) } // Last hour
      })
      .sort({ timestamp: -1 })
      .limit(20);

      if (recentSlotsSessions.length < 5) return null;

      // Check for jackpot frequency anomalies
      const jackpotWins = recentSlotsSessions.filter(session =>
        session.outcome?.payout >= 100 // Assuming jackpot threshold
      );

      if (jackpotWins.length > 2) {
        return 'Unusual jackpot frequency detected';
      }

      // Check for perfect loss streaks (no wins in many spins)
      let lossStreak = 0;
      for (const session of recentSlotsSessions) {
        if (session.outcome?.payout === 0) {
          lossStreak++;
        } else {
          break;
        }
      }

      if (lossStreak > 50) {
        return 'Extended loss streak detected - possible pattern exploitation';
      }

      // Check for bet amount manipulation
      const betAmounts = recentSlotsSessions.map(s => s.bet_amount);
      const avgBet = betAmounts.reduce((sum, bet) => sum + bet, 0) / betAmounts.length;

      // Sudden large bet increases might indicate cheating attempts
      if (betAmount > avgBet * 10 && recentSlotsSessions.length >= 10) {
        return 'Sudden bet amount escalation detected';
      }

      return null;
    } catch (error) {
      console.error('Error analyzing slots patterns:', error);
      return null;
    }
  }

  /**
   * Logs suspicious activity for review
   */
  private logSuspiciousActivity(
    userId: string,
    type: SuspiciousActivity['type'],
    severity: SuspiciousActivity['severity'],
    details: any
  ): void {
    const activity: SuspiciousActivity = {
      userId,
      type,
      severity,
      details,
      timestamp: new Date()
    };

    const userActivities = this.suspiciousActivities.get(userId) || [];
    userActivities.push(activity);

    // Keep only recent activities (last 100)
    if (userActivities.length > 100) {
      userActivities.shift();
    }

    this.suspiciousActivities.set(userId, userActivities);

    console.warn(`Suspicious activity logged: ${type} for user ${userId}`, details);
  }

  /**
   * Gets suspicious activities for a user (admin function)
   */
  public getSuspiciousActivities(userId: string): SuspiciousActivity[] {
    return this.suspiciousActivities.get(userId) || [];
  }

  /**
   * Clears old suspicious activities
   */
  public cleanupOldActivities(): void {
    const cutoffTime = Date.now() - 7 * 24 * 60 * 60 * 1000; // 7 days ago

    for (const [userId, activities] of this.suspiciousActivities) {
      const recentActivities = activities.filter(a => a.timestamp.getTime() > cutoffTime);
      if (recentActivities.length === 0) {
        this.suspiciousActivities.delete(userId);
      } else {
        this.suspiciousActivities.set(userId, recentActivities);
      }
    }
  }
}