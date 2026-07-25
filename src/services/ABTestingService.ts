import { MonitoringService } from './MonitoringService';

export interface ABTest {
  id: string;
  name: string;
  description: string;
  variants: Array<{
    id: string;
    name: string;
    weight: number; // Percentage weight for distribution
    config: Record<string, any>;
  }>;
  targetAudience?: {
    userSegments?: string[];
    countries?: string[];
    platforms?: string[];
  };
  startDate: Date;
  endDate?: Date;
  status: 'draft' | 'active' | 'completed' | 'paused';
  metrics: Array<{
    name: string;
    type: 'conversion' | 'engagement' | 'revenue';
    target?: number;
  }>;
  results?: {
    variantResults: Array<{
      variantId: string;
      sampleSize: number;
      metrics: Record<string, number>;
      confidence: number;
    }>;
    winner?: string;
    significance: number;
  };
}

export interface ABTestAssignment {
  testId: string;
  userId: string;
  variantId: string;
  assignedAt: Date;
  metadata?: Record<string, any>;
}

export class ABTestingService {
  private static instance: ABTestingService;
  private monitoringService: MonitoringService;
  private tests: Map<string, ABTest> = new Map();
  private userAssignments: Map<string, ABTestAssignment[]> = new Map();

  private constructor() {
    this.monitoringService = MonitoringService.getInstance();
  }

  public static getInstance(): ABTestingService {
    if (!ABTestingService.instance) {
      ABTestingService.instance = new ABTestingService();
    }
    return ABTestingService.instance;
  }

  public createTest(test: Omit<ABTest, 'id' | 'status'>): string {
    const testId = `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const newTest: ABTest = {
      ...test,
      id: testId,
      status: 'draft'
    };

    this.tests.set(testId, newTest);

    this.monitoringService.captureMessage(`A/B Test created: ${test.name}`, 'info', {
      testId,
      variants: test.variants.length
    });

    return testId;
  }

  public startTest(testId: string): boolean {
    const test = this.tests.get(testId);
    if (!test || test.status !== 'draft') {
      return false;
    }

    // Validate test configuration
    if (!this.validateTest(test)) {
      return false;
    }

    test.status = 'active';
    test.startDate = new Date();

    this.monitoringService.captureMessage(`A/B Test started: ${test.name}`, 'info', {
      testId,
      variants: test.variants.length
    });

    return true;
  }

  public pauseTest(testId: string): boolean {
    const test = this.tests.get(testId);
    if (!test || test.status !== 'active') {
      return false;
    }

    test.status = 'paused';

    this.monitoringService.captureMessage(`A/B Test paused: ${test.name}`, 'info', { testId });

    return true;
  }

  public endTest(testId: string): boolean {
    const test = this.tests.get(testId);
    if (!test || !['active', 'paused'].includes(test.status)) {
      return false;
    }

    test.status = 'completed';
    test.endDate = new Date();

    // Calculate results
    test.results = this.calculateResults(test);

    this.monitoringService.captureMessage(`A/B Test completed: ${test.name}`, 'info', {
      testId,
      winner: test.results.winner
    });

    return true;
  }

  public assignUserToVariant(
    testId: string,
    userId: string,
    userContext?: {
      country?: string;
      platform?: string;
      segment?: string;
    }
  ): string | null {
    const test = this.tests.get(testId);
    if (!test || test.status !== 'active') {
      return null;
    }

    // Check if user is already assigned
    const existingAssignments = this.userAssignments.get(userId) || [];
    const existingAssignment = existingAssignments.find(a => a.testId === testId);

    if (existingAssignment) {
      return existingAssignment.variantId;
    }

    // Check target audience
    if (test.targetAudience && !this.isUserInTargetAudience(userContext, test.targetAudience)) {
      return null;
    }

    // Assign variant based on weights
    const variantId = this.selectVariant(test.variants);

    const assignment: ABTestAssignment = {
      testId,
      userId,
      variantId,
      assignedAt: new Date()
    };

    if (!this.userAssignments.has(userId)) {
      this.userAssignments.set(userId, []);
    }
    this.userAssignments.get(userId)!.push(assignment);

    this.monitoringService.recordUserAction('ab_test_assignment', userId, {
      testId,
      variantId,
      testName: test.name
    });

    return variantId;
  }

  public getUserVariant(testId: string, userId: string): string | null {
    const assignments = this.userAssignments.get(userId) || [];
    const assignment = assignments.find(a => a.testId === testId);
    return assignment ? assignment.variantId : null;
  }

  public recordTestEvent(
    testId: string,
    userId: string,
    eventType: string,
    value?: number,
    metadata?: Record<string, any>
  ): void {
    const test = this.tests.get(testId);
    if (!test || test.status !== 'active') {
      return;
    }

    const variantId = this.getUserVariant(testId, userId);
    if (!variantId) {
      return;
    }

    this.monitoringService.recordUserAction(`ab_test_${eventType}`, userId, {
      testId,
      variantId,
      testName: test.name,
      value,
      ...metadata
    });
  }

  public getTestResults(testId: string): ABTest['results'] | null {
    const test = this.tests.get(testId);
    return test?.results || null;
  }

  public getActiveTests(): ABTest[] {
    return Array.from(this.tests.values()).filter(test => test.status === 'active');
  }

  public getAllTests(): ABTest[] {
    return Array.from(this.tests.values());
  }

  private validateTest(test: ABTest): boolean {
    // Validate variant weights sum to 100
    const totalWeight = test.variants.reduce((sum, variant) => sum + variant.weight, 0);
    if (Math.abs(totalWeight - 100) > 0.01) {
      return false;
    }

    // Validate at least 2 variants
    if (test.variants.length < 2) {
      return false;
    }

    // Validate variant IDs are unique
    const variantIds = test.variants.map(v => v.id);
    if (new Set(variantIds).size !== variantIds.length) {
      return false;
    }

    return true;
  }

  private selectVariant(variants: ABTest['variants']): string {
    const random = Math.random() * 100;
    let cumulativeWeight = 0;

    for (const variant of variants) {
      cumulativeWeight += variant.weight;
      if (random <= cumulativeWeight) {
        return variant.id;
      }
    }

    // Fallback to first variant
    return variants[0].id;
  }

  private isUserInTargetAudience(
    userContext: { country?: string; platform?: string; segment?: string } | undefined,
    targetAudience: NonNullable<ABTest['targetAudience']>
  ): boolean {
    if (!userContext) {
      return true; // Include all users if no context provided
    }

    if (targetAudience.countries && userContext.country) {
      if (!targetAudience.countries.includes(userContext.country)) {
        return false;
      }
    }

    if (targetAudience.platforms && userContext.platform) {
      if (!targetAudience.platforms.includes(userContext.platform)) {
        return false;
      }
    }

    if (targetAudience.userSegments && userContext.segment) {
      if (!targetAudience.userSegments.includes(userContext.segment)) {
        return false;
      }
    }

    return true;
  }

  private calculateResults(test: ABTest): NonNullable<ABTest['results']> {
    const variantResults: Array<{
      variantId: string;
      sampleSize: number;
      metrics: Record<string, number>;
      confidence: number;
    }> = [];

    // Group assignments by variant
    const variantAssignments = new Map<string, string[]>();

    for (const [userId, assignments] of this.userAssignments) {
      const assignment = assignments.find(a => a.testId === test.id);
      if (assignment) {
        if (!variantAssignments.has(assignment.variantId)) {
          variantAssignments.set(assignment.variantId, []);
        }
        variantAssignments.get(assignment.variantId)!.push(userId);
      }
    }

    // Calculate metrics for each variant (simplified - would need actual event data in production)
    for (const variant of test.variants) {
      const users = variantAssignments.get(variant.id) || [];
      const sampleSize = users.length;

      // Mock metrics calculation - in real implementation, this would aggregate actual event data
      const metrics: Record<string, number> = {};
      for (const metric of test.metrics) {
        metrics[metric.name] = Math.random() * 100; // Mock data
      }

      variantResults.push({
        variantId: variant.id,
        sampleSize,
        metrics,
        confidence: sampleSize > 30 ? 0.95 : 0.8 // Simplified confidence calculation
      });
    }

    // Determine winner based on primary metric (simplified)
    let winner: string | undefined;
    if (test.metrics.length > 0) {
      const primaryMetric = test.metrics[0].name;
      let bestValue = -Infinity;
      let bestVariant: string | undefined;

      for (const result of variantResults) {
        if (result.metrics[primaryMetric] > bestValue) {
          bestValue = result.metrics[primaryMetric];
          bestVariant = result.variantId;
        }
      }

      winner = bestVariant;
    }

    // Calculate statistical significance (simplified)
    const significance = variantResults.length >= 2 ? 0.85 : 0;

    return {
      variantResults,
      winner,
      significance
    };
  }
}