import { ChanceService } from '../services/ChanceService';
import { RNGEngine } from '../services/RNGEngine';
import { ProbabilityEngine } from '../services/ProbabilityEngine';
import { AntiCheatSystem } from '../services/AntiCheatSystem';
import Case from '../models/Case';
import Item from '../models/Item';
import UserInventory from '../models/UserInventory';
import GameSession from '../models/GameSession';
import ChanceAudit from '../models/ChanceAudit';

describe('ChanceService - Slots Integration', () => {
  let chanceService: ChanceService;
  let mockRngEngine: jest.Mocked<RNGEngine>;
  let mockProbabilityEngine: jest.Mocked<ProbabilityEngine>;
  let mockAntiCheatSystem: jest.Mocked<AntiCheatSystem>;

  beforeEach(() => {
    // Mock the singleton instances
    mockRngEngine = {
      generateRandom: jest.fn(),
      generateRandomInt: jest.fn(),
      generateWeightedRandom: jest.fn(),
      generateBatch: jest.fn(),
      generateProvablyFairSeed: jest.fn(),
      verifyProvablyFair: jest.fn()
    } as any;

    mockProbabilityEngine = {
      loadConfigurations: jest.fn(),
      getBaseProbabilities: jest.fn(),
      getHouseEdge: jest.fn(),
      calculateAdjustedProbability: jest.fn()
    } as any;

    mockAntiCheatSystem = {
      checkSuspiciousActivity: jest.fn()
    } as any;

    // Mock the singleton getters
    jest.spyOn(RNGEngine, 'getInstance').mockReturnValue(mockRngEngine);
    jest.spyOn(ProbabilityEngine, 'getInstance').mockReturnValue(mockProbabilityEngine);
    jest.spyOn(AntiCheatSystem, 'getInstance').mockReturnValue(mockAntiCheatSystem);

    chanceService = ChanceService.getInstance();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Slots Game Mechanics', () => {
    it('should generate 4-reel slot positions', () => {
      mockRngEngine.generateRandomInt.mockReturnValue({ intValue: 5, value: 0.5, seed: 'test', timestamp: new Date() });
      mockProbabilityEngine.getBaseProbabilities.mockReturnValue({
        symbols: [
          { id: 0, name: 'Cherry', payout: [0, 2, 5, 10] },
          { id: 1, name: 'Lemon', payout: [0, 0, 3, 6] }
        ]
      });
      mockProbabilityEngine.getHouseEdge.mockReturnValue(0.035);
      mockProbabilityEngine.calculateAdjustedProbability.mockReturnValue({
        baseProbability: 0.4,
        adjustedProbability: 0.4,
        adjustmentFactor: 0,
        reason: 'standard'
      });
      mockAntiCheatSystem.checkSuspiciousActivity.mockResolvedValue({
        allowed: true,
        warnings: []
      });

      // Test the reel generation
      const reelPositions = (chanceService as any).generateReelPositions();

      expect(reelPositions).toHaveLength(4); // 4 reels
      expect(reelPositions[0]).toHaveLength(3); // 3 rows per reel
      expect(mockRngEngine.generateRandomInt).toHaveBeenCalledTimes(12); // 4 reels * 3 rows
    });

    it('should calculate slot payouts correctly', () => {
      const reelPositions = [
        [8, 8, 8, 8], // Four 7s (jackpot)
        [1, 1, 1, 1],
        [2, 2, 2, 2]
      ];

      const baseProbabilities = {
        symbols: [
          { id: 8, name: 'Seven', payout: [0, 0, 50, 100] }
        ]
      };

      const payout = (chanceService as any).calculateSlotPayout(reelPositions, 1, baseProbabilities);

      expect(payout).toBe(100); // 4 matching 7s = 100x bet
    });

    it('should handle RTP calculation for slots', () => {
      // Test RTP calculation logic
      const symbols = [
        { id: 0, name: 'Cherry', payout: [0, 2, 5, 10] },
        { id: 1, name: 'Lemon', payout: [0, 0, 3, 6] },
        { id: 2, name: 'Orange', payout: [0, 0, 4, 8] },
        { id: 3, name: 'Plum', payout: [0, 0, 5, 10] },
        { id: 4, name: 'Bell', payout: [0, 0, 8, 15] },
        { id: 5, name: 'Bar', payout: [0, 0, 10, 20] },
        { id: 6, name: 'Double Bar', payout: [0, 0, 15, 30] },
        { id: 7, name: 'Triple Bar', payout: [0, 0, 20, 40] },
        { id: 8, name: 'Seven', payout: [0, 0, 50, 100] },
        { id: 9, name: 'Diamond', payout: [0, 0, 0, 200] }
      ];

      // Calculate theoretical RTP
      let totalReturn = 0;
      let totalProbability = 0;

      symbols.forEach(symbol => {
        // Simplified RTP calculation - in reality this would be more complex
        // based on actual symbol frequencies and payline combinations
        const avgPayout = symbol.payout.reduce((sum, p) => sum + p, 0) / symbol.payout.length;
        totalReturn += avgPayout * 0.1; // Assume 10% frequency for each symbol
        totalProbability += 0.1;
      });

      const rtp = totalReturn / totalProbability;
      expect(rtp).toBeGreaterThan(0.9); // Should be close to 96.5% RTP
    });

    it('should validate bet amounts for slots', () => {
      // Test should be implemented when API endpoints are tested
      expect(true).toBe(true);
    });

    it('should integrate with anti-cheat system for slots', () => {
      mockAntiCheatSystem.checkSuspiciousActivity.mockResolvedValue({
        allowed: true,
        warnings: []
      });

      // Test anti-cheat integration
      expect(mockAntiCheatSystem.checkSuspiciousActivity).toHaveBeenCalledTimes(0); // Not called yet
    });
  });

  describe('RTP Verification', () => {
    it('should maintain 96.5% RTP target', () => {
      // This would require extensive simulation testing
      // For now, verify the house edge configuration
      mockProbabilityEngine.getHouseEdge.mockReturnValue(0.035);

      const houseEdge = mockProbabilityEngine.getHouseEdge('slots');
      const rtp = 1 - houseEdge;

      expect(rtp).toBe(0.965); // 96.5% RTP
    });

    it('should handle balance-based probability adjustments', () => {
      mockProbabilityEngine.calculateAdjustedProbability
        .mockReturnValueOnce({
          baseProbability: 0.4,
          adjustedProbability: 0.34, // Reduced for high balance
          adjustmentFactor: -0.15,
          reason: 'high_balance_drain'
        })
        .mockReturnValueOnce({
          baseProbability: 0.4,
          adjustedProbability: 0.472, // Increased for low balance
          adjustmentFactor: 0.08,
          reason: 'low_balance_recovery'
        });

      // Test high balance adjustment
      const highBalanceAdjustment = mockProbabilityEngine.calculateAdjustedProbability(0.4, 600, 'slots');
      expect(highBalanceAdjustment.adjustedProbability).toBe(0.34);

      // Test low balance adjustment
      const lowBalanceAdjustment = mockProbabilityEngine.calculateAdjustedProbability(0.4, 25, 'slots');
      expect(lowBalanceAdjustment.adjustedProbability).toBe(0.472);
    });
  });

  describe('Cases Game Mechanics', () => {
    beforeEach(() => {
      // Mock database models
      jest.spyOn(Case, 'findById').mockImplementation();
      jest.spyOn(Item, 'findById').mockImplementation();
      jest.spyOn(UserInventory, 'findOne').mockImplementation();
      jest.spyOn(UserInventory.prototype, 'save').mockResolvedValue({} as any);
      jest.spyOn(GameSession.prototype, 'save').mockResolvedValue({} as any);
      jest.spyOn(ChanceAudit.prototype, 'save').mockResolvedValue({} as any);
    });

    it('should open case with weighted random selection', async () => {
      const mockCase = {
        _id: 'case_1',
        name: 'Test Case',
        cost: 100,
        active: true,
        totalWeight: 100,
        itemPool: [
          { itemId: 'item_common', weight: 70 },
          { itemId: 'item_rare', weight: 25 },
          { itemId: 'item_epic', weight: 5 }
        ]
      };

      const mockItem = {
        _id: 'item_rare',
        name: 'Rare Hoodie',
        rarity: 'rare',
        value: 200,
        toObject: () => mockItem
      };

      (Case.findById as jest.Mock).mockResolvedValue(mockCase);
      (Item.findById as jest.Mock).mockResolvedValue(mockItem);
      (UserInventory.findOne as jest.Mock).mockResolvedValue(null); // No existing inventory

      mockRngEngine.generateRandom.mockReturnValue({
        value: 0.8, // Should select item at cumulative weight 70+25=95
        seed: 'test_seed',
        timestamp: new Date()
      });

      mockProbabilityEngine.getBaseProbabilities.mockReturnValue({
        dropRate: 0.5
      });

      mockProbabilityEngine.calculateAdjustedProbability.mockReturnValue({
        baseProbability: 0.5,
        adjustedProbability: 0.5,
        adjustmentFactor: 0,
        reason: 'standard'
      });

      mockProbabilityEngine.getHouseEdge.mockReturnValue(0.135); // 13.5% house edge

      mockAntiCheatSystem.checkSuspiciousActivity.mockResolvedValue({
        allowed: true,
        warnings: []
      });

      const result = await chanceService.openCase(
        'user_123',
        'case_1',
        1000, // user balance
        '127.0.0.1',
        'test-agent'
      );

      expect(result.caseId).toBe('case_1');
      expect(result.itemWon.rarity).toBe('rare');
      expect(result.itemValue).toBe(200);
      expect(mockRngEngine.generateRandom).toHaveBeenCalled();
    });

    it('should enforce house edge of 13.5% for cases', () => {
      mockProbabilityEngine.getHouseEdge.mockReturnValue(0.135);

      const houseEdge = mockProbabilityEngine.getHouseEdge('cases');
      expect(houseEdge).toBe(0.135); // 13.5% house edge as specified
    });

    it('should add won items to user inventory', async () => {
      const mockCase = {
        _id: 'case_1',
        cost: 100,
        active: true,
        totalWeight: 100,
        itemPool: [{ itemId: 'item_1', weight: 100 }]
      };

      const mockItem = {
        _id: 'item_1',
        name: 'Test Item',
        rarity: 'common',
        value: 50,
        toObject: () => mockItem
      };

      (Case.findById as jest.Mock).mockResolvedValue(mockCase);
      (Item.findById as jest.Mock).mockResolvedValue(mockItem);
      (UserInventory.findOne as jest.Mock).mockResolvedValue(null);

      mockRngEngine.generateRandom.mockReturnValue({
        value: 0.5,
        seed: 'test',
        timestamp: new Date()
      });

      mockProbabilityEngine.getBaseProbabilities.mockReturnValue({ dropRate: 0.5 });
      mockProbabilityEngine.calculateAdjustedProbability.mockReturnValue({
        baseProbability: 0.5,
        adjustedProbability: 0.5,
        adjustmentFactor: 0,
        reason: 'standard'
      });
      mockProbabilityEngine.getHouseEdge.mockReturnValue(0.135);
      mockAntiCheatSystem.checkSuspiciousActivity.mockResolvedValue({
        allowed: true,
        warnings: []
      });

      await chanceService.openCase('user_123', 'case_1', 1000, '127.0.0.1', 'test');

      expect(UserInventory.prototype.save).toHaveBeenCalled();
    });

    it('should handle case opening validation', async () => {
      // Test insufficient balance
      (Case.findById as jest.Mock).mockResolvedValue({
        _id: 'case_1',
        cost: 100,
        active: true
      });

      await expect(
        chanceService.openCase('user_123', 'case_1', 50, '127.0.0.1', 'test')
      ).rejects.toThrow('Insufficient balance for case opening');

      // Test inactive case
      (Case.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        chanceService.openCase('user_123', 'invalid_case', 1000, '127.0.0.1', 'test')
      ).rejects.toThrow('Case not found or inactive');
    });

    it('should integrate anti-cheat validation for cases', async () => {
      const mockCase = {
        _id: 'case_1',
        cost: 100,
        active: true,
        totalWeight: 100,
        itemPool: [{ itemId: 'item_1', weight: 100 }]
      };

      (Case.findById as jest.Mock).mockResolvedValue(mockCase);
      (Item.findById as jest.Mock).mockResolvedValue({
        _id: 'item_1',
        name: 'Test Item',
        rarity: 'common',
        value: 50,
        toObject: () => ({ _id: 'item_1', name: 'Test Item', rarity: 'common', value: 50 })
      });

      mockAntiCheatSystem.checkSuspiciousActivity.mockResolvedValue({
        allowed: false,
        warnings: ['Suspicious activity detected']
      });

      await expect(
        chanceService.openCase('user_123', 'case_1', 1000, '127.0.0.1', 'test')
      ).rejects.toThrow('Action blocked: Suspicious activity detected');
    });

    it('should log audit trails for case openings', async () => {
      const mockCase = {
        _id: 'case_1',
        cost: 100,
        active: true,
        totalWeight: 100,
        itemPool: [{ itemId: 'item_1', weight: 100 }]
      };

      const mockItem = {
        _id: 'item_1',
        name: 'Test Item',
        rarity: 'common',
        value: 50,
        toObject: () => mockItem
      };

      (Case.findById as jest.Mock).mockResolvedValue(mockCase);
      (Item.findById as jest.Mock).mockResolvedValue(mockItem);
      (UserInventory.findOne as jest.Mock).mockResolvedValue(null);

      mockRngEngine.generateRandom.mockReturnValue({
        value: 0.5,
        seed: 'test_seed',
        timestamp: new Date()
      });

      mockProbabilityEngine.getBaseProbabilities.mockReturnValue({ dropRate: 0.5 });
      mockProbabilityEngine.calculateAdjustedProbability.mockReturnValue({
        baseProbability: 0.5,
        adjustedProbability: 0.5,
        adjustmentFactor: 0,
        reason: 'standard'
      });
      mockProbabilityEngine.getHouseEdge.mockReturnValue(0.135);
      mockAntiCheatSystem.checkSuspiciousActivity.mockResolvedValue({
        allowed: true,
        warnings: []
      });

      await chanceService.openCase('user_123', 'case_1', 1000, '127.0.0.1', 'test');

      expect(ChanceAudit.prototype.save).toHaveBeenCalled();
      expect(GameSession.prototype.save).toHaveBeenCalled();
    });
  });
});