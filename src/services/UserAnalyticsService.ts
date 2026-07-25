import { MonitoringService } from './MonitoringService';

export interface UserAction {
  userId: string;
  action: string;
  timestamp: Date;
  metadata?: Record<string, any>;
  sessionId?: string;
  deviceInfo?: {
    userAgent: string;
    ip: string;
    platform: string;
  };
}

export interface UserSession {
  sessionId: string;
  userId: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  actions: UserAction[];
  deviceInfo: {
    userAgent: string;
    ip: string;
    platform: string;
  };
}

export interface UserBehaviorMetrics {
  userId: string;
  totalSessions: number;
  averageSessionDuration: number;
  mostCommonActions: Array<{ action: string; count: number }>;
  lastActivity: Date;
  retentionRate: number;
  engagementScore: number;
  preferredGameModes: string[];
  spendingPatterns: {
    totalSpent: number;
    averageTransaction: number;
    frequency: number;
  };
}

export class UserAnalyticsService {
  private static instance: UserAnalyticsService;
  private monitoringService: MonitoringService;
  private activeSessions: Map<string, UserSession> = new Map();
  private userMetrics: Map<string, UserBehaviorMetrics> = new Map();

  private constructor() {
    this.monitoringService = MonitoringService.getInstance();
  }

  public static getInstance(): UserAnalyticsService {
    if (!UserAnalyticsService.instance) {
      UserAnalyticsService.instance = new UserAnalyticsService();
    }
    return UserAnalyticsService.instance;
  }

  public startUserSession(
    userId: string,
    sessionId: string,
    deviceInfo: { userAgent: string; ip: string; platform: string }
  ): void {
    const session: UserSession = {
      sessionId,
      userId,
      startTime: new Date(),
      actions: [],
      deviceInfo
    };

    this.activeSessions.set(sessionId, session);

    this.monitoringService.recordUserAction('session_start', userId, {
      sessionId,
      deviceInfo
    });
  }

  public endUserSession(sessionId: string): void {
    const session = this.activeSessions.get(sessionId);
    if (!session) return;

    session.endTime = new Date();
    session.duration = session.endTime.getTime() - session.startTime.getTime();

    this.activeSessions.delete(sessionId);

    // Update user metrics
    this.updateUserMetrics(session.userId, session);

    this.monitoringService.recordUserAction('session_end', session.userId, {
      sessionId,
      duration: session.duration
    });
  }

  public recordUserAction(action: UserAction): void {
    const session = this.activeSessions.get(action.sessionId || '');
    if (session) {
      session.actions.push(action);
    }

    this.monitoringService.recordUserAction(action.action, action.userId, {
      ...action.metadata,
      sessionId: action.sessionId,
      deviceInfo: action.deviceInfo
    });

    // Update real-time metrics
    this.updateUserMetrics(action.userId);
  }

  public recordGameEvent(
    userId: string,
    eventType: string,
    gameId: string,
    data: any,
    sessionId?: string
  ): void {
    this.monitoringService.recordGameEvent(eventType, gameId, userId, {
      ...data,
      sessionId
    });

    // Update game-specific analytics
    this.updateGameAnalytics(userId, eventType, data);
  }

  public recordPurchase(
    userId: string,
    amount: number,
    currency: string,
    itemType: string,
    sessionId?: string
  ): void {
    this.monitoringService.recordPaymentEvent('purchase', amount, currency, userId);

    // Update spending patterns
    this.updateSpendingAnalytics(userId, amount, currency, itemType);
  }

  public getUserBehaviorMetrics(userId: string): UserBehaviorMetrics | null {
    return this.userMetrics.get(userId) || null;
  }

  public getActiveSessionsCount(): number {
    return this.activeSessions.size;
  }

  public getTopActions(limit: number = 10): Array<{ action: string; count: number }> {
    const actionCounts = new Map<string, number>();

    // Aggregate actions from all sessions
    for (const session of this.activeSessions.values()) {
      for (const action of session.actions) {
        actionCounts.set(action.action, (actionCounts.get(action.action) || 0) + 1);
      }
    }

    return Array.from(actionCounts.entries())
      .map(([action, count]) => ({ action, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  public getUserRetentionData(days: number = 30): {
    retainedUsers: number;
    totalUsers: number;
    retentionRate: number;
  } {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    let retainedUsers = 0;
    let totalUsers = 0;

    for (const metrics of this.userMetrics.values()) {
      totalUsers++;
      if (metrics.lastActivity >= cutoffDate) {
        retainedUsers++;
      }
    }

    return {
      retainedUsers,
      totalUsers,
      retentionRate: totalUsers > 0 ? retainedUsers / totalUsers : 0
    };
  }

  private updateUserMetrics(userId: string, session?: UserSession): void {
    let metrics = this.userMetrics.get(userId);

    if (!metrics) {
      metrics = {
        userId,
        totalSessions: 0,
        averageSessionDuration: 0,
        mostCommonActions: [],
        lastActivity: new Date(),
        retentionRate: 0,
        engagementScore: 0,
        preferredGameModes: [],
        spendingPatterns: {
          totalSpent: 0,
          averageTransaction: 0,
          frequency: 0
        }
      };
      this.userMetrics.set(userId, metrics);
    }

    if (session) {
      metrics.totalSessions++;
      metrics.lastActivity = session.endTime || new Date();

      // Update average session duration
      const totalDuration = metrics.averageSessionDuration * (metrics.totalSessions - 1) + (session.duration || 0);
      metrics.averageSessionDuration = totalDuration / metrics.totalSessions;

      // Update most common actions
      this.updateActionFrequency(metrics, session.actions);
    }

    // Calculate engagement score (simplified)
    metrics.engagementScore = this.calculateEngagementScore(metrics);
  }

  private updateActionFrequency(metrics: UserBehaviorMetrics, actions: UserAction[]): void {
    const actionCounts = new Map<string, number>();

    // Count actions
    for (const action of actions) {
      actionCounts.set(action.action, (actionCounts.get(action.action) || 0) + 1);
    }

    // Update most common actions
    metrics.mostCommonActions = Array.from(actionCounts.entries())
      .map(([action, count]) => ({ action, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }

  private updateGameAnalytics(userId: string, eventType: string, data: any): void {
    // Track game preferences and performance
    const metrics = this.userMetrics.get(userId);
    if (!metrics) return;

    if (eventType === 'game_start' && data.gameMode) {
      if (!metrics.preferredGameModes.includes(data.gameMode)) {
        metrics.preferredGameModes.push(data.gameMode);
      }
    }
  }

  private updateSpendingAnalytics(
    userId: string,
    amount: number,
    currency: string,
    itemType: string
  ): void {
    const metrics = this.userMetrics.get(userId);
    if (!metrics) return;

    metrics.spendingPatterns.totalSpent += amount;
    // Simplified frequency calculation - would need more sophisticated tracking in production
    metrics.spendingPatterns.frequency += 1;
    metrics.spendingPatterns.averageTransaction =
      metrics.spendingPatterns.totalSpent / metrics.spendingPatterns.frequency;
  }

  private calculateEngagementScore(metrics: UserBehaviorMetrics): number {
    // Simplified engagement score calculation
    const sessionScore = Math.min(metrics.totalSessions / 10, 1) * 30;
    const durationScore = Math.min(metrics.averageSessionDuration / (30 * 60 * 1000), 1) * 30; // 30 minutes max
    const actionScore = Math.min(metrics.mostCommonActions.length / 5, 1) * 40;

    return sessionScore + durationScore + actionScore;
  }

  public getAnalyticsSummary(): {
    activeUsers: number;
    totalSessions: number;
    averageSessionDuration: number;
    topActions: Array<{ action: string; count: number }>;
    retentionRate: number;
  } {
    const activeUsers = this.activeSessions.size;
    let totalSessions = 0;
    let totalDuration = 0;

    for (const metrics of this.userMetrics.values()) {
      totalSessions += metrics.totalSessions;
      totalDuration += metrics.averageSessionDuration * metrics.totalSessions;
    }

    const averageSessionDuration = totalSessions > 0 ? totalDuration / totalSessions : 0;
    const retentionData = this.getUserRetentionData();

    return {
      activeUsers,
      totalSessions,
      averageSessionDuration,
      topActions: this.getTopActions(5),
      retentionRate: retentionData.retentionRate
    };
  }
}