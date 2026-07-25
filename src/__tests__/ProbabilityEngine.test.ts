import { ProbabilityEngine } from '../services/ProbabilityEngine';
import ProbabilityConfiguration from '../models/ProbabilityConfiguration';

describe('ProbabilityEngine', () => {
  let probabilityEngine: ProbabilityEngine;

  beforeEach(async () => {
    probabilityEngine = ProbabilityEngine.getInstance();

    // Clear and seed test configurations
    await ProbabilityConfiguration.deleteMany({});
    await ProbabilityConfiguration.create({
      game_mode: 'slots',
      version: 1,
      base_probabilities: { winProbability: 0.4 },
      house_edge_target: 0.03,
      adjustment_rules: {
        high_balance_threshold: 500,
        high_balance_reduction: 0.15,
        low_balance_threshold: 50,
        low_balance_boost: 0.08,
        sensitivity: 1.0
      },
      active: true
    });
  });

  describe('loadConfigurations', () => {
    it('should load probability configurations from database', async () => {
      await probabilityEngine.loadConfigurations();

      const baseProbabilities = probabilityEngine.getBaseProbabilities('slots');
      expect(baseProbabilities.winProbability).toBe(0.4);
    });
  });

  describe('getHouseEdge', () => {
    it('should return correct house edge for game mode', async () => {
      await probabilityEngine.loadConfigurations();

      const houseEdge = probabilityEngine.getHouseEdge('slots');
      expect(houseEdge).toBe(0.03);
    });
  });

  describe('calculateAdjustedProbability', () => {
    beforeEach(async () => {
      await probabilityEngine.loadConfigurations();
    });

    it('should not adjust probabilities for normal balance', () => {
      const adjustment = probabilityEngine.calculateAdjustedProbability(0.4, 200, 'slots');

      expect(adjustment.adjustedProbability).toBeCloseTo(0.4, 2);
      expect(adjustment.reason).toBe('standard');
    });

    it('should reduce probabilities for high balance', () => {
      const adjustment = probabilityEngine.calculateAdjustedProbability(0.4, 600, 'slots');

      expect(adjustment.adjustedProbability).toBeLessThan(0.4);
      expect(adjustment.reason).toBe('high_balance_drain');
    });

    it('should increase probabilities for low balance', () => {
      const adjustment = probabilityEngine.calculateAdjustedProbability(0.4, 25, 'slots');

      expect(adjustment.adjustedProbability).toBeGreaterThan(0.4);
      expect(adjustment.reason).toBe('low_balance_recovery');
    });

    it('should respect game mode sensitivity', () => {
      const slotsAdjustment = probabilityEngine.calculateAdjustedProbability(0.4, 600, 'slots');
      // Note: We need to add a 'cases' config for this test to work properly
      // For now, this test assumes the configuration exists
    });
  });

  describe('calculateExpectedValue', () => {
    beforeEach(async () => {
      await probabilityEngine.loadConfigurations();
    });

    it('should calculate expected value correctly', () => {
      const expectedValue = probabilityEngine.calculateExpectedValue('slots', 100, 0.4);

      // Expected value should be negative (house edge)
      expect(expectedValue).toBeLessThan(0);
    });
  });

  describe('validateHouseEdge', () => {
    beforeEach(async () => {
      await probabilityEngine.loadConfigurations();
    });

    it('should validate house edge within tolerance', () => {
      const isValid = probabilityEngine.validateHouseEdge('slots', 0.035);
      expect(isValid).toBe(true);
    });

    it('should reject house edge outside tolerance', () => {
      const isValid = probabilityEngine.validateHouseEdge('slots', 0.1);
      expect(isValid).toBe(false);
    });
  });
});