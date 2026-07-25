import * as Sentry from '@sentry/node';
import { client as datadogClient, v1 } from '@datadog/datadog-api-client';

export class MonitoringService {
  private static instance: MonitoringService;
  private datadogMetrics: v1.MetricsApi;

  private constructor() {
    // Initialize Sentry
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV || 'development',
      tracesSampleRate: 1.0,
    });

    // Initialize DataDog
    const configuration = datadogClient.createConfiguration({
      authMethods: {
        apiKeyAuth: process.env.DATADOG_API_KEY,
        appKeyAuth: process.env.DATADOG_APP_KEY,
      },
    });
    this.datadogMetrics = new v1.MetricsApi(configuration);
  }

  public static getInstance(): MonitoringService {
    if (!MonitoringService.instance) {
      MonitoringService.instance = new MonitoringService();
    }
    return MonitoringService.instance;
  }

  public captureException(error: Error, context?: any): void {
    Sentry.withScope((scope) => {
      if (context) {
        scope.setContext('additional_info', context);
      }
      Sentry.captureException(error);
    });
  }

  public captureMessage(message: string, level: Sentry.SeverityLevel = 'info', context?: any): void {
    Sentry.withScope((scope) => {
      scope.setLevel(level);
      if (context) {
        scope.setContext('additional_info', context);
      }
      Sentry.captureMessage(message);
    });
  }

  public async sendMetric(
    metricName: string,
    value: number,
    tags?: Record<string, string>
  ): Promise<void> {
    try {
      const series: v1.Series[] = [{
        metric: metricName,
        points: [[Date.now() / 1000, value]],
        tags: tags ? Object.entries(tags).map(([k, v]) => `${k}:${v}`) : undefined,
      }];

      await this.datadogMetrics.submitMetrics({ body: { series } });
    } catch (error) {
      console.error('Failed to send metric to DataDog:', error);
      this.captureException(error as Error, { metricName, value, tags });
    }
  }

  public incrementCounter(metricName: string, tags?: Record<string, string>): void {
    this.sendMetric(metricName, 1, tags);
  }

  public recordTiming(metricName: string, duration: number, tags?: Record<string, string>): void {
    this.sendMetric(metricName, duration, tags);
  }

  public recordUserAction(action: string, userId?: string, metadata?: Record<string, any>): void {
    const tags: Record<string, string> = {};
    if (userId) tags.user_id = userId;
    this.incrementCounter(`user_action.${action}`, tags);

    if (metadata) {
      this.captureMessage(`User action: ${action}`, 'info', { userId, ...metadata });
    }
  }

  public recordGameEvent(eventType: string, gameId: string, userId?: string, data?: any): void {
    const tags: Record<string, string> = { game_id: gameId };
    if (userId) tags.user_id = userId;

    this.incrementCounter(`game_event.${eventType}`, tags);

    if (data) {
      this.captureMessage(`Game event: ${eventType}`, 'info', { gameId, userId, ...data });
    }
  }

  public recordPaymentEvent(eventType: string, amount: number, currency: string, userId?: string): void {
    const tags: Record<string, string> = { currency };
    if (userId) tags.user_id = userId;

    this.sendMetric(`payment.${eventType}`, amount, tags);
  }

  public recordError(error: Error, context?: any): void {
    this.captureException(error, context);
    this.incrementCounter('error.count', { type: error.name });
  }
}