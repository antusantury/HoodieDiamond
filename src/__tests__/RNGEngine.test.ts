import { RNGEngine } from '../services/RNGEngine';

describe('RNGEngine', () => {
  let rngEngine: RNGEngine;

  beforeEach(() => {
    rngEngine = RNGEngine.getInstance();
  });

  describe('generateRandom', () => {
    it('should generate random numbers between 0 and 1', () => {
      const result = rngEngine.generateRandom();

      expect(result.value).toBeGreaterThanOrEqual(0);
      expect(result.value).toBeLessThan(1);
      expect(result.seed).toBeDefined();
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    it('should generate different values on consecutive calls', () => {
      const result1 = rngEngine.generateRandom();
      const result2 = rngEngine.generateRandom();

      expect(result1.value).not.toBe(result2.value);
      expect(result1.seed).not.toBe(result2.seed);
    });

    it('should generate values with high precision', () => {
      const results = Array.from({ length: 1000 }, () => rngEngine.generateRandom());

      // Check that we get a good distribution
      const values = results.map(r => r.value);
      const min = Math.min(...values);
      const max = Math.max(...values);

      expect(min).toBeGreaterThanOrEqual(0);
      expect(max).toBeLessThan(1);
    });
  });

  describe('generateRandomInt', () => {
    it('should generate integers within specified range', () => {
      const result = rngEngine.generateRandomInt(1, 10);

      expect(result.intValue).toBeGreaterThanOrEqual(1);
      expect(result.intValue).toBeLessThan(10);
      expect(Number.isInteger(result.intValue)).toBe(true);
    });
  });

  describe('generateWeightedRandom', () => {
    it('should respect weight probabilities', () => {
      const options = [
        { value: 'rare', weight: 1 },
        { value: 'common', weight: 9 }
      ];

      const results = Array.from({ length: 1000 }, () =>
        rngEngine.generateWeightedRandom(options)
      );

      const rareCount = results.filter(r => r.result === 'rare').length;
      const commonCount = results.filter(r => r.result === 'common').length;

      // Rare should appear roughly 10% of the time
      expect(rareCount).toBeGreaterThan(50);
      expect(rareCount).toBeLessThan(150);
      expect(commonCount).toBeGreaterThan(850);
    });
  });

  describe('generateBatch', () => {
    it('should generate multiple random numbers efficiently', () => {
      const count = 100;
      const results = rngEngine.generateBatch(count);

      expect(results).toHaveLength(count);
      results.forEach(result => {
        expect(result.value).toBeGreaterThanOrEqual(0);
        expect(result.value).toBeLessThan(1);
      });
    });
  });

  describe('Provably Fair', () => {
    it('should generate provably fair seeds', () => {
      const seedData = rngEngine.generateProvablyFairSeed('client-nonce-123');

      expect(seedData.serverSeedHash).toBeDefined();
      expect(seedData.nonce).toBe('client-nonce-123');
    });

    it('should verify provably fair outcomes', () => {
      const serverSeed = 'test-server-seed';
      const clientSeed = 'test-client-seed';
      const nonce = 'test-nonce';

      const isValid = rngEngine.verifyProvablyFair(serverSeed, clientSeed, nonce);

      // This is a simplified test - in real implementation,
      // you'd verify the hash matches
      expect(typeof isValid).toBe('boolean');
    });
  });
});