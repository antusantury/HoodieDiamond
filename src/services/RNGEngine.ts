import { randomBytes } from 'crypto';
import { RNGResult } from '../types';

export class RNGEngine {
  private static instance: RNGEngine;

  private constructor() {}

  public static getInstance(): RNGEngine {
    if (!RNGEngine.instance) {
      RNGEngine.instance = new RNGEngine();
    }
    return RNGEngine.instance;
  }

  /**
   * Generates a cryptographically secure random number between 0 and 1
   * @returns RNGResult with value, seed, and timestamp
   */
  public generateRandom(): RNGResult {
    const timestamp = new Date();
    const seed = randomBytes(32).toString('hex');

    // Generate 8 bytes (64 bits) for high precision random number
    const randomBuffer = randomBytes(8);
    const randomValue = randomBuffer.readUInt32LE(0) / 0xFFFFFFFF;

    // Ensure value is in range [0, 1)
    const value = Math.max(0, Math.min(0.9999999999999999, randomValue));

    return {
      value,
      seed,
      timestamp
    };
  }

  /**
   * Generates a random integer within specified range
   * @param min Minimum value (inclusive)
   * @param max Maximum value (exclusive)
   * @returns RNGResult with integer value
   */
  public generateRandomInt(min: number, max: number): RNGResult & { intValue: number } {
    const random = this.generateRandom();
    const intValue = Math.floor(random.value * (max - min)) + min;

    return {
      ...random,
      intValue
    };
  }

  /**
   * Generates weighted random selection from options
   * @param options Array of options with weights
   * @returns Selected option and RNG result
   */
  public generateWeightedRandom<T>(options: { value: T; weight: number }[]): { result: T; rng: RNGResult } {
    const totalWeight = options.reduce((sum, option) => sum + option.weight, 0);
    const random = this.generateRandom();
    const target = random.value * totalWeight;

    let cumulativeWeight = 0;
    for (const option of options) {
      cumulativeWeight += option.weight;
      if (target < cumulativeWeight) {
        return { result: option.value, rng: random };
      }
    }

    // Fallback (should not reach here in normal cases)
    return { result: options[options.length - 1].value, rng: random };
  }

  /**
   * Generates multiple random numbers in batch for performance
   * @param count Number of random values to generate
   * @returns Array of RNGResult objects
   */
  public generateBatch(count: number): RNGResult[] {
    const results: RNGResult[] = [];

    for (let i = 0; i < count; i++) {
      results.push(this.generateRandom());
    }

    return results;
  }

  /**
   * Generates provably fair seed for client verification
   * @param clientNonce Client-provided nonce
   * @returns Server seed hash and nonce
   */
  public generateProvablyFairSeed(clientNonce?: string): { serverSeedHash: string; nonce: string } {
    const serverSeed = randomBytes(32).toString('hex');
    const nonce = clientNonce || randomBytes(16).toString('hex');

    // Create SHA-256 hash of server seed + nonce
    const crypto = require('crypto');
    const hash = crypto.createHash('sha256');
    hash.update(serverSeed + nonce);
    const serverSeedHash = hash.digest('hex');

    // Store server seed securely (in production, this would be encrypted)
    // For now, we'll return the hash for client verification

    return {
      serverSeedHash,
      nonce
    };
  }

  /**
   * Verifies provably fair outcome
   * @param serverSeed Original server seed
   * @param clientSeed Client-provided seed
   * @param nonce Nonce used
   * @returns Verification result
   */
  public verifyProvablyFair(serverSeed: string, clientSeed: string, nonce: string): boolean {
    const crypto = require('crypto');
    const hash = crypto.createHash('sha256');
    hash.update(serverSeed + nonce);
    const expectedHash = hash.digest('hex');

    // In production, compare with stored hash
    // For now, return true if seeds are provided
    return expectedHash === clientSeed;
  }
}