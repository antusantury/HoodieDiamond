import { Router } from 'express';
import { ChanceService } from '../services/ChanceService';
import { gameActionLimiter, userGameActionLimiter } from '../middleware/rateLimiter';
import { authenticateToken, validateBalance } from '../middleware/auth';

const router = Router();
const chanceService = ChanceService.getInstance();

/**
 * POST /api/games/slots/play
 * Executes slot game with RNG and 4-reel mechanics
 */
router.post('/slots/play', gameActionLimiter, userGameActionLimiter, authenticateToken, validateBalance, async (req, res) => {
  try {
    const { betAmount, lines = 5, clientSeed } = req.body; // Default to 5 paylines
    const userId = req.user!.id;
    const userBalance = req.user!.balance;

    if (!betAmount || betAmount < 0.1 || betAmount > 1000) {
      return res.status(400).json({ error: 'Bet amount must be between 0.1 and 1000 TON' });
    }

    if (lines < 1 || lines > 5) {
      return res.status(400).json({ error: 'Lines must be between 1 and 5' });
    }

    const totalBet = betAmount * lines;
    if (userBalance < totalBet) {
      return res.status(400).json({ error: 'Insufficient balance for bet' });
    }

    const result = await chanceService.generateGameOutcome(
      userId,
      'slots',
      totalBet,
      userBalance,
      req.ip || 'unknown',
      req.get('User-Agent') || 'unknown',
      clientSeed
    );

    res.json({
      success: true,
      data: {
        sessionId: result.sessionId,
        reelPositions: result.reelPositions,
        winLines: result.winLines || [],
        payout: result.payout || 0,
        totalBet,
        netResult: (result.payout || 0) - totalBet,
        newBalance: userBalance + ((result.payout || 0) - totalBet),
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error('Slots play error:', error);
    res.status(500).json({
      error: 'Failed to play slots',
      message: error.message
    });
  }
});

/**
 * POST /api/games/cases/open
 * Opens case with weighted random selection using Chance System
 */
router.post('/cases/open', gameActionLimiter, userGameActionLimiter, authenticateToken, validateBalance, async (req, res) => {
  try {
    const { caseId, clientSeed } = req.body;
    const userId = req.user!.id;
    const userBalance = req.user!.balance;

    if (!caseId) {
      return res.status(400).json({ error: 'Case ID is required' });
    }

    const result = await chanceService.openCase(
      userId,
      caseId,
      userBalance,
      req.ip || 'unknown',
      req.get('User-Agent') || 'unknown',
      clientSeed
    );

    res.json({
      success: true,
      data: {
        sessionId: result.sessionId,
        caseId: result.caseId,
        itemWon: result.itemWon,
        itemValue: result.itemValue,
        rarity: result.rarity,
        adjustedProbability: result.adjustedProbability,
        newBalance: userBalance - 100, // Cost already deducted in service (simplified)
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error('Case opening error:', error);
    res.status(500).json({
      error: 'Failed to open case',
      message: error.message
    });
  }
});

/**
 * GET /api/games/cases/list
 * Returns available cases
 */
router.get('/cases/list', async (req, res) => {
  try {
    const Case = require('../models/Case').default;
    const cases = await Case.find({ active: true }).select('name description cost rarity');

    res.json({
      success: true,
      data: cases,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Case list error:', error);
    res.status(500).json({
      error: 'Failed to retrieve cases',
      message: error.message
    });
  }
});

/**
 * GET /api/games/cases/:caseId
 * Returns case details and item pool probabilities
 */
router.get('/cases/:caseId', async (req, res) => {
  try {
    const { caseId } = req.params;
    const Case = require('../models/Case').default;
    const Item = require('../models/Item').default;

    const caseData = await Case.findById(caseId).populate('itemPool.itemId');
    if (!caseData || !caseData.active) {
      return res.status(404).json({ error: 'Case not found' });
    }

    // Calculate probabilities for transparency
    const totalWeight = caseData.totalWeight;
    const itemProbabilities = caseData.itemPool.map((poolItem: any) => ({
      item: {
        _id: poolItem.itemId._id,
        name: poolItem.itemId.name,
        rarity: poolItem.itemId.rarity,
        value: poolItem.itemId.value
      },
      weight: poolItem.weight,
      probability: (poolItem.weight / totalWeight * 100).toFixed(2) + '%'
    }));

    res.json({
      success: true,
      data: {
        case: {
          _id: caseData._id,
          name: caseData.name,
          description: caseData.description,
          cost: caseData.cost,
          rarity: caseData.rarity
        },
        itemProbabilities,
        totalWeight,
        houseEdge: '13.5%' // As specified in requirements
      },
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Case details error:', error);
    res.status(500).json({
      error: 'Failed to retrieve case details',
      message: error.message
    });
  }
});

/**
 * POST /api/games/contract/merge
 * Executes contract merge with item validation and value calculation
 */
router.post('/contract/merge', gameActionLimiter, userGameActionLimiter, authenticateToken, async (req, res) => {
  try {
    const { itemIds, clientSeed } = req.body;
    const userId = req.user!.id;
    const userBalance = req.user!.balance;

    if (!itemIds || !Array.isArray(itemIds) || itemIds.length < 3 || itemIds.length > 10) {
      return res.status(400).json({ error: 'Contract merge requires 3-10 item IDs' });
    }

    // Remove duplicates
    const uniqueItemIds = [...new Set(itemIds)];
    if (uniqueItemIds.length !== itemIds.length) {
      return res.status(400).json({ error: 'Duplicate item IDs not allowed' });
    }

    const result = await chanceService.executeContractMerge(
      userId,
      uniqueItemIds,
      userBalance,
      req.ip || 'unknown',
      req.get('User-Agent') || 'unknown',
      clientSeed
    );

    res.json({
      success: true,
      data: {
        sessionId: result.sessionId,
        itemIds: uniqueItemIds,
        inputItems: result.inputItems,
        resultItem: result.resultItem,
        outcome: result.outcome,
        valueChange: result.valueChange,
        adjustedProbability: result.adjustedProbability,
        newBalance: userBalance, // Contracts don't affect balance
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error('Contract merge error:', error);
    res.status(500).json({
      error: 'Failed to merge contract',
      message: error.message
    });
  }
});

/**
 * POST /api/games/upgrade/attempt
 * Executes upgrade attempt with success probability based on value ratio
 */
router.post('/upgrade/attempt', gameActionLimiter, userGameActionLimiter, authenticateToken, validateBalance, async (req, res) => {
  try {
    const { inputItemId, targetItemId, clientSeed } = req.body;
    const userId = req.user!.id;
    const userBalance = req.user!.balance;

    if (!inputItemId || !targetItemId) {
      return res.status(400).json({ error: 'Input and target item IDs required' });
    }

    const result = await chanceService.executeUpgradeAttempt(
      userId,
      inputItemId,
      targetItemId,
      userBalance,
      req.ip || 'unknown',
      req.get('User-Agent') || 'unknown',
      clientSeed
    );

    res.json({
      success: true,
      data: {
        sessionId: result.sessionId,
        inputItem: result.inputItem,
        targetItem: result.targetItem,
        success: result.success,
        valueRatio: result.valueRatio,
        upgradeCost: result.upgradeCost,
        adjustedProbability: result.adjustedProbability,
        newBalance: result.newBalance,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error('Upgrade attempt error:', error);
    res.status(500).json({
      error: 'Failed to attempt upgrade',
      message: error.message
    });
  }
});

/**
 * GET /api/games/slots/config
 * Returns slots game configuration and paytable
 */
router.get('/slots/config', async (req, res) => {
  try {
    const config = {
      reels: 4,
      rows: 3,
      symbols: [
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
      ],
      paylines: [
        [[0,0], [1,0], [2,0], [3,0]], // Top line
        [[0,1], [1,1], [2,1], [3,1]], // Middle line
        [[0,2], [1,2], [2,2], [3,2]], // Bottom line
        [[0,0], [1,1], [2,0], [3,1]], // V shape
        [[0,2], [1,1], [2,2], [3,1]]  // Inverted V
      ],
      minBet: 0.1,
      maxBet: 1000,
      rtp: 96.5,
      houseEdge: 3.5
    };

    res.json({
      success: true,
      data: config,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
   console.error('Slots config error:', error);
   res.status(500).json({
     error: 'Failed to get slots configuration',
     message: error.message
   });
 }
});

/**
* GET /api/games/contract/probabilities
* Returns contract probability tables for transparency
*/
router.get('/contract/probabilities', async (req, res) => {
 try {
   const { itemCount } = req.query;

   const tables = {
     3: { down: 0.45, same: 0.30, up: 0.25, expectedMultiplier: 0.95, houseEdge: '5%' },
     4: { down: 0.42, same: 0.28, up: 0.30, expectedMultiplier: 0.98, houseEdge: '2%' },
     5: { down: 0.40, same: 0.25, up: 0.35, expectedMultiplier: 1.00, houseEdge: '0%' },
     6: { down: 0.38, same: 0.22, up: 0.40, expectedMultiplier: 1.02, houseEdge: '2%' },
     7: { down: 0.36, same: 0.20, up: 0.44, expectedMultiplier: 1.04, houseEdge: '4%' },
     8: { down: 0.34, same: 0.18, up: 0.48, expectedMultiplier: 1.06, houseEdge: '6%' },
     9: { down: 0.32, same: 0.16, up: 0.52, expectedMultiplier: 1.08, houseEdge: '8%' },
     10: { down: 0.30, same: 0.15, up: 0.55, expectedMultiplier: 1.10, houseEdge: '10%' }
   };

   if (itemCount && tables[parseInt(itemCount as string) as keyof typeof tables]) {
     res.json({
       success: true,
       data: {
         itemCount: parseInt(itemCount as string),
         probabilities: tables[parseInt(itemCount as string) as keyof typeof tables]
       },
       timestamp: new Date().toISOString()
     });
   } else {
     res.json({
       success: true,
       data: {
         allTables: tables,
         note: 'Probabilities adjust based on item count (3-10 items)'
       },
       timestamp: new Date().toISOString()
     });
   }
 } catch (error: any) {
   console.error('Contract probabilities error:', error);
   res.status(500).json({
     error: 'Failed to retrieve contract probabilities',
     message: error.message
   });
 }
});

/**
* GET /api/games/inventory/:userId
* Returns user inventory for contract selection
*/
router.get('/inventory/:userId', authenticateToken, async (req, res) => {
 try {
   const { userId } = req.params;
   const requestingUserId = req.user!.id;

   // Users can only view their own inventory
   if (userId !== requestingUserId) {
     return res.status(403).json({ error: 'Access denied: Can only view own inventory' });
   }

   const UserInventory = require('../models/UserInventory').default;
   const Item = require('../models/Item').default;

   const inventory = await UserInventory.find({
     user_id: userId,
     quantity: { $gt: 0 }
   }).populate('item_id');

   const inventoryItems = inventory.map((entry: any) => ({
     inventory_id: entry._id,
     item: entry.item_id,
     quantity: entry.quantity,
     acquired_at: entry.acquired_at,
     source: entry.source
   }));

   res.json({
     success: true,
     data: {
       userId,
       items: inventoryItems,
       totalItems: inventoryItems.length
     },
     timestamp: new Date().toISOString()
   });
 } catch (error: any) {
   console.error('Inventory retrieval error:', error);
   res.status(500).json({
     error: 'Failed to retrieve inventory',
     message: error.message
   });
 }
});

export default router;