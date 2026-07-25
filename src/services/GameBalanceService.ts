import { MonitoringService } from './MonitoringService';
import { UserAnalyticsService } from './UserAnalyticsService';

export interface GameBalanceMetrics {
  gameMode: string;
  totalPlays: number;
  winRate: number;
  averageSessionDuration: number;
  playerRetention: number;
  revenuePerPlay: number;
  dropRates: Record<string, number>;
  difficultyCurve: number[]; // Difficulty progression over time
  playerSatisfaction: number; // 1-10 scale
  churnRate: number;
  lastUpdated: Date;
}

export interface BalanceAdjustment {
  id: string;
  gameMode: string;
  adjustmentType: 'probability' | 'difficulty' | 'rewards' | 'pricing';
  parameter: string;
  oldValue: any;
  newValue: any;
  reason: string;
  expectedImpact: string;
  appliedAt: Date;
  results?: {
    observedImpact: string;
    metricsDelta: Record<string, number>;
    success: boolean;
  };
}

export interface OptimizationSuggestion {
  id: string;
  gameMode: string;
  issue: string;
  suggestion: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  potentialImpact: string;
  confidence: number; // 0-1
  data: Record<string, any>;
}

export class GameBalanceService {
  private static instance: GameBalanceService;
  private monitoringService: MonitoringService;
  private analyticsService: UserAnalyticsService;
  private balanceMetrics: Map<string, GameBalanceMetrics> = new Map();
  private adjustments: BalanceAdjustment[] = [];
  private optimizationSuggestions: OptimizationSuggestion[] = [];

  private constructor() {
    this.monitoringService = MonitoringService.getInstance();
    this.analyticsService = UserAnalyticsService.getInstance();
  }

  public static getInstance(): GameBalanceService {
    if (!GameBalanceService.instance) {
      GameBalanceService.instance = new GameBalanceService();
    }
    return GameBalanceService.instance;
  }

  public updateGameMetrics(gameMode: string, metrics: Partial<GameBalanceMetrics>): void {
    let existingMetrics = this.balanceMetrics.get(gameMode);

    if (!existingMetrics) {
      existingMetrics = {
        gameMode,
        totalPlays: 0,
        winRate: 0,
        averageSessionDuration: 0,
        playerRetention: 0,
        revenuePerPlay: 0,
        dropRates: {},
        difficultyCurve: [],
        playerSatisfaction: 5,
        churnRate: 0,
        lastUpdated: new Date()
      };
      this.balanceMetrics.set(gameMode, existingMetrics);
    }

    // Update metrics
    Object.assign(existingMetrics, metrics);
    existingMetrics.lastUpdated = new Date();

    // Send metrics to monitoring
    this.monitoringService.sendMetric(`game_balance.${gameMode}.win_rate`, existingMetrics.winRate);
    this.monitoringService.sendMetric(`game_balance.${gameMode}.retention`, existingMetrics.playerRetention);
    this.monitoringService.sendMetric(`game_balance.${gameMode}.satisfaction`, existingMetrics.playerSatisfaction);

    // Check for balance issues and generate suggestions
    this.analyzeBalanceIssues(gameMode, existingMetrics);
  }

  public applyBalanceAdjustment(adjustment: Omit<BalanceAdjustment, 'id' | 'appliedAt'>): string {
    const adjustmentId = `adj_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const fullAdjustment: BalanceAdjustment = {
      ...adjustment,
      id: adjustmentId,
      appliedAt: new Date()
    };

    this.adjustments.push(fullAdjustment);

    this.monitoringService.captureMessage(`Balance adjustment applied: ${adjustment.gameMode}`, 'info', {
      adjustmentId,
      type: adjustment.adjustmentType,
      parameter: adjustment.parameter,
      oldValue: adjustment.oldValue,
      newValue: adjustment.newValue
    });

    return adjustmentId;
  }

  public recordAdjustmentResults(
    adjustmentId: string,
    observedImpact: string,
    metricsDelta: Record<string, number>,
    success: boolean
  ): void {
    const adjustment = this.adjustments.find(a => a.id === adjustmentId);
    if (!adjustment) return;

    adjustment.results = {
      observedImpact,
      metricsDelta,
      success
    };

    this.monitoringService.captureMessage(`Balance adjustment results: ${adjustment.gameMode}`, 'info', {
      adjustmentId,
      success,
      metricsDelta
    });
  }

  public getBalanceMetrics(gameMode?: string): GameBalanceMetrics[] {
    if (gameMode) {
      const metrics = this.balanceMetrics.get(gameMode);
      return metrics ? [metrics] : [];
    }
    return Array.from(this.balanceMetrics.values());
  }

  public getBalanceAdjustments(gameMode?: string): BalanceAdjustment[] {
    if (gameMode) {
      return this.adjustments.filter(a => a.gameMode === gameMode);
    }
    return this.adjustments;
  }

  public getOptimizationSuggestions(gameMode?: string, priority?: string): OptimizationSuggestion[] {
    let suggestions = this.optimizationSuggestions;

    if (gameMode) {
      suggestions = suggestions.filter(s => s.gameMode === gameMode);
    }

    if (priority) {
      suggestions = suggestions.filter(s => s.priority === priority);
    }

    return suggestions.sort((a, b) => {
      const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  public generateBalanceReport(gameMode: string): {
    metrics: GameBalanceMetrics;
    recentAdjustments: BalanceAdjustment[];
    suggestions: OptimizationSuggestion[];
    healthScore: number;
    recommendations: string[];
  } {
    const metrics = this.balanceMetrics.get(gameMode);
    if (!metrics) {
      throw new Error(`No metrics found for game mode: ${gameMode}`);
    }

    const recentAdjustments = this.adjustments
      .filter(a => a.gameMode === gameMode)
      .sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime())
      .slice(0, 10);

    const suggestions = this.optimizationSuggestions.filter(s => s.gameMode === gameMode);

    const healthScore = this.calculateHealthScore(metrics);
    const recommendations = this.generateRecommendations(metrics, suggestions);

    return {
      metrics,
      recentAdjustments,
      suggestions,
      healthScore,
      recommendations
    };
  }

  public optimizeGameMode(gameMode: string): OptimizationSuggestion[] {
    const metrics = this.balanceMetrics.get(gameMode);
    if (!metrics) return [];

    const suggestions: OptimizationSuggestion[] = [];

    // Analyze win rate
    if (metrics.winRate < 0.05) {
      suggestions.push({
        id: `opt_${Date.now()}_winrate_low`,
        gameMode,
        issue: 'Win rate too low',
        suggestion: 'Increase drop rates for rare items or adjust difficulty curve',
        priority: 'high',
        potentialImpact: 'Improved player satisfaction and retention',
        confidence: 0.8,
        data: { currentWinRate: metrics.winRate }
      });
    } else if (metrics.winRate > 0.3) {
      suggestions.push({
        id: `opt_${Date.now()}_winrate_high`,
        gameMode,
        issue: 'Win rate too high',
        suggestion: 'Reduce drop rates or increase difficulty',
        priority: 'medium',
        potentialImpact: 'Better game balance and perceived value',
        confidence: 0.7,
        data: { currentWinRate: metrics.winRate }
      });
    }

    // Analyze retention
    if (metrics.playerRetention < 0.3) {
      suggestions.push({
        id: `opt_${Date.now()}_retention_low`,
        gameMode,
        issue: 'Low player retention',
        suggestion: 'Review session duration and engagement metrics',
        priority: 'critical',
        potentialImpact: 'Increased long-term revenue',
        confidence: 0.9,
        data: { currentRetention: metrics.playerRetention }
      });
    }

    // Analyze session duration
    if (metrics.averageSessionDuration < 300000) { // 5 minutes
      suggestions.push({
        id: `opt_${Date.now()}_session_short`,
        gameMode,
        issue: 'Short session duration',
        suggestion: 'Add more engaging content or optimize pacing',
        priority: 'high',
        potentialImpact: 'Better player engagement',
        confidence: 0.75,
        data: { currentDuration: metrics.averageSessionDuration }
      });
    }

    // Analyze churn rate
    if (metrics.churnRate > 0.4) {
      suggestions.push({
        id: `opt_${Date.now()}_churn_high`,
        gameMode,
        issue: 'High churn rate',
        suggestion: 'Investigate pain points and improve onboarding',
        priority: 'critical',
        potentialImpact: 'Reduced customer acquisition costs',
        confidence: 0.85,
        data: { currentChurn: metrics.churnRate }
      });
    }

    // Add suggestions to the list
    this.optimizationSuggestions.push(...suggestions);

    return suggestions;
  }

  private analyzeBalanceIssues(gameMode: string, metrics: GameBalanceMetrics): void {
    // Remove old suggestions for this game mode
    this.optimizationSuggestions = this.optimizationSuggestions.filter(
      s => !(s.gameMode === gameMode && Date.now() - parseInt(s.id.split('_')[1]) > 24 * 60 * 60 * 1000) // Older than 24 hours
    );

    // Generate new suggestions
    this.optimizeGameMode(gameMode);
  }

  private calculateHealthScore(metrics: GameBalanceMetrics): number {
    let score = 0;

    // Win rate contribution (ideal range: 0.1 - 0.25)
    if (metrics.winRate >= 0.1 && metrics.winRate <= 0.25) {
      score += 25;
    } else if (metrics.winRate >= 0.05 && metrics.winRate <= 0.3) {
      score += 15;
    }

    // Retention contribution
    score += Math.min(metrics.playerRetention * 25, 25);

    // Satisfaction contribution
    score += (metrics.playerSatisfaction / 10) * 20;

    // Churn penalty
    score -= metrics.churnRate * 30;

    return Math.max(0, Math.min(100, score));
  }

  private generateRecommendations(
    metrics: GameBalanceMetrics,
    suggestions: OptimizationSuggestion[]
  ): string[] {
    const recommendations: string[] = [];

    if (metrics.winRate < 0.1) {
      recommendations.push('Consider increasing reward frequency to improve player satisfaction');
    }

    if (metrics.playerRetention < 0.4) {
      recommendations.push('Focus on improving player retention through better content pacing');
    }

    if (metrics.churnRate > 0.3) {
      recommendations.push('Investigate reasons for high churn and improve player onboarding');
    }

    if (metrics.averageSessionDuration < 600000) { // 10 minutes
      recommendations.push('Work on increasing session duration through more engaging mechanics');
    }

    // Add suggestions as recommendations
    suggestions.slice(0, 3).forEach(suggestion => {
      recommendations.push(`${suggestion.priority.toUpperCase()}: ${suggestion.suggestion}`);
    });

    return recommendations;
  }
}