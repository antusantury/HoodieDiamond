import { MonitoringService } from './MonitoringService';

export interface MobileOptimizationConfig {
  enableCompression: boolean;
  imageOptimization: boolean;
  lazyLoading: boolean;
  prefetchResources: boolean;
  adaptiveUI: boolean;
  touchGestures: boolean;
  offlineSupport: boolean;
}

export interface MobilePerformanceMetrics {
  platform: 'ios' | 'android' | 'windows';
  loadTime: number;
  memoryUsage: number;
  batteryImpact: number;
  networkRequests: number;
  cacheHitRate: number;
  errorRate: number;
  timestamp: Date;
}

export interface MobileUserPreferences {
  userId: string;
  preferredPlatform: 'ios' | 'android' | 'windows';
  screenSize: {
    width: number;
    height: number;
  };
  touchEnabled: boolean;
  networkType: 'wifi' | 'cellular' | 'unknown';
  batteryLevel?: number;
  theme: 'light' | 'dark' | 'auto';
  language: string;
  notifications: boolean;
  hapticFeedback: boolean;
  lastUpdated: Date;
}

export class MobileOptimizationService {
  private static instance: MobileOptimizationService;
  private monitoringService: MonitoringService;
  private config: MobileOptimizationConfig;
  private performanceMetrics: Map<string, MobilePerformanceMetrics[]> = new Map();
  private userPreferences: Map<string, MobileUserPreferences> = new Map();

  private constructor() {
    this.monitoringService = MonitoringService.getInstance();
    this.config = {
      enableCompression: true,
      imageOptimization: true,
      lazyLoading: true,
      prefetchResources: true,
      adaptiveUI: true,
      touchGestures: true,
      offlineSupport: true
    };
  }

  public static getInstance(): MobileOptimizationService {
    if (!MobileOptimizationService.instance) {
      MobileOptimizationService.instance = new MobileOptimizationService();
    }
    return MobileOptimizationService.instance;
  }

  public updateConfig(newConfig: Partial<MobileOptimizationConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.monitoringService.captureMessage('Mobile optimization config updated', 'info', newConfig);
  }

  public getConfig(): MobileOptimizationConfig {
    return { ...this.config };
  }

  public recordPerformanceMetrics(
    sessionId: string,
    platform: 'ios' | 'android' | 'windows',
    metrics: Omit<MobilePerformanceMetrics, 'platform' | 'timestamp'>
  ): void {
    const performanceMetric: MobilePerformanceMetrics = {
      ...metrics,
      platform,
      timestamp: new Date()
    };

    if (!this.performanceMetrics.has(sessionId)) {
      this.performanceMetrics.set(sessionId, []);
    }

    this.performanceMetrics.get(sessionId)!.push(performanceMetric);

    // Send to monitoring
    this.monitoringService.sendMetric(`mobile.performance.${platform}.load_time`, metrics.loadTime);
    this.monitoringService.sendMetric(`mobile.performance.${platform}.memory_usage`, metrics.memoryUsage);
    this.monitoringService.sendMetric(`mobile.performance.${platform}.error_rate`, metrics.errorRate);
  }

  public updateUserPreferences(userId: string, preferences: Partial<MobileUserPreferences>): void {
    const existing = this.userPreferences.get(userId) || {
      userId,
      preferredPlatform: 'android',
      screenSize: { width: 375, height: 667 },
      touchEnabled: true,
      networkType: 'unknown',
      theme: 'auto',
      language: 'en',
      notifications: true,
      hapticFeedback: true,
      lastUpdated: new Date()
    };

    const updated: MobileUserPreferences = {
      ...existing,
      ...preferences,
      lastUpdated: new Date()
    };

    this.userPreferences.set(userId, updated);

    this.monitoringService.recordUserAction('mobile_preferences_updated', userId, preferences);
  }

  public getUserPreferences(userId: string): MobileUserPreferences | null {
    return this.userPreferences.get(userId) || null;
  }

  public getOptimizedContent(userId: string, contentType: string, baseContent: any): any {
    const preferences = this.getUserPreferences(userId);

    if (!preferences) {
      return baseContent; // Return base content if no preferences
    }

    const optimized = { ...baseContent };

    // Apply platform-specific optimizations
    switch (preferences.preferredPlatform) {
      case 'ios':
        optimized.ui = this.optimizeForIOS(optimized.ui, preferences);
        break;
      case 'android':
        optimized.ui = this.optimizeForAndroid(optimized.ui, preferences);
        break;
      case 'windows':
        optimized.ui = this.optimizeForWindows(optimized.ui, preferences);
        break;
    }

    // Apply screen size optimizations
    if (preferences.screenSize.width < 375) {
      optimized.layout = 'compact';
    } else if (preferences.screenSize.width > 768) {
      optimized.layout = 'tablet';
    }

    // Apply theme
    optimized.theme = preferences.theme;

    return optimized;
  }

  public getPerformanceAnalytics(platform?: 'ios' | 'android' | 'windows'): {
    averageLoadTime: number;
    averageMemoryUsage: number;
    averageErrorRate: number;
    totalSessions: number;
    platformBreakdown: Record<string, number>;
  } {
    const allMetrics: MobilePerformanceMetrics[] = [];

    for (const metrics of this.performanceMetrics.values()) {
      if (!platform || metrics.some(m => m.platform === platform)) {
        allMetrics.push(...metrics.filter(m => !platform || m.platform === platform));
      }
    }

    if (allMetrics.length === 0) {
      return {
        averageLoadTime: 0,
        averageMemoryUsage: 0,
        averageErrorRate: 0,
        totalSessions: 0,
        platformBreakdown: {}
      };
    }

    const averageLoadTime = allMetrics.reduce((sum, m) => sum + m.loadTime, 0) / allMetrics.length;
    const averageMemoryUsage = allMetrics.reduce((sum, m) => sum + m.memoryUsage, 0) / allMetrics.length;
    const averageErrorRate = allMetrics.reduce((sum, m) => sum + m.errorRate, 0) / allMetrics.length;

    const platformBreakdown: Record<string, number> = {};
    allMetrics.forEach(m => {
      platformBreakdown[m.platform] = (platformBreakdown[m.platform] || 0) + 1;
    });

    return {
      averageLoadTime,
      averageMemoryUsage,
      averageErrorRate,
      totalSessions: this.performanceMetrics.size,
      platformBreakdown
    };
  }

  public optimizeImageForMobile(imageUrl: string, userId: string): string {
    const preferences = this.getUserPreferences(userId);

    if (!preferences || !this.config.imageOptimization) {
      return imageUrl;
    }

    // Determine optimal image size based on screen size
    const { width, height } = preferences.screenSize;
    const maxDimension = Math.max(width, height);

    let size = 'small';
    if (maxDimension > 1024) size = 'large';
    else if (maxDimension > 768) size = 'medium';

    // Add mobile optimization parameters
    const separator = imageUrl.includes('?') ? '&' : '?';
    return `${imageUrl}${separator}mobile=1&size=${size}&platform=${preferences.preferredPlatform}`;
  }

  public shouldEnableOfflineMode(userId: string): boolean {
    if (!this.config.offlineSupport) return false;

    const preferences = this.getUserPreferences(userId);
    return preferences ? preferences.networkType === 'cellular' : false;
  }

  public getAdaptiveUISettings(userId: string): {
    layout: 'compact' | 'normal' | 'tablet';
    touchTargets: 'small' | 'normal' | 'large';
    fontSize: 'small' | 'normal' | 'large';
    animations: boolean;
  } {
    const preferences = this.getUserPreferences(userId);

    if (!preferences) {
      return {
        layout: 'normal',
        touchTargets: 'normal',
        fontSize: 'normal',
        animations: true
      };
    }

    const { screenSize, touchEnabled } = preferences;

    // Determine layout
    let layout: 'compact' | 'normal' | 'tablet' = 'normal';
    if (screenSize.width < 375) layout = 'compact';
    else if (screenSize.width > 768) layout = 'tablet';

    // Determine touch targets
    let touchTargets: 'small' | 'normal' | 'large' = 'normal';
    if (!touchEnabled) touchTargets = 'small';
    else if (screenSize.width < 375) touchTargets = 'large';

    // Determine font size
    let fontSize: 'small' | 'normal' | 'large' = 'normal';
    if (screenSize.width < 375) fontSize = 'small';
    else if (screenSize.width > 768) fontSize = 'large';

    return {
      layout,
      touchTargets,
      fontSize,
      animations: this.config.adaptiveUI
    };
  }

  private optimizeForIOS(ui: any, preferences: MobileUserPreferences): any {
    return {
      ...ui,
      style: {
        ...ui.style,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        webkitTouchCallout: 'none',
        webkitUserSelect: 'none'
      },
      hapticFeedback: preferences.hapticFeedback,
      safeAreaInsets: true
    };
  }

  private optimizeForAndroid(ui: any, preferences: MobileUserPreferences): any {
    return {
      ...ui,
      style: {
        ...ui.style,
        fontFamily: 'Roboto, "Helvetica Neue", Arial, sans-serif'
      },
      materialDesign: true,
      rippleEffect: true
    };
  }

  private optimizeForWindows(ui: any, preferences: MobileUserPreferences): any {
    return {
      ...ui,
      style: {
        ...ui.style,
        fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif'
      },
      fluentDesign: true
    };
  }
}