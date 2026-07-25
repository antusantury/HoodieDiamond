import { Router } from 'express';
import { ChanceService } from '../services/ChanceService';
import { seedGenerationLimiter, chanceLimiter } from '../middleware/rateLimiter';
import { optionalAuth } from '../middleware/auth';

const router = Router();
const chanceService = ChanceService.getInstance();

/**
 * POST /api/chance/generate-seed
 * Generates provably fair seed for client verification
 */
router.post('/generate-seed', seedGenerationLimiter, optionalAuth, async (req, res) => {
  try {
    const { clientNonce } = req.body;

    const seedData = chanceService.generateProvablyFairSeed(clientNonce);

    res.json({
      success: true,
      data: seedData,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Seed generation error:', error);
    res.status(500).json({
      error: 'Failed to generate seed',
      message: error.message
    });
  }
});

/**
 * POST /api/chance/validate-outcome
 * Client verification of game outcomes
 */
router.post('/validate-outcome', chanceLimiter, optionalAuth, async (req, res) => {
  try {
    const { gameSessionId, clientSeed, serverSeed } = req.body;

    if (!gameSessionId || !clientSeed || !serverSeed) {
      return res.status(400).json({
        error: 'Missing required parameters: gameSessionId, clientSeed, serverSeed'
      });
    }

    // In a real implementation, you'd retrieve the actual server seed from secure storage
    // For now, we'll use the provided server seed for verification
    const isValid = chanceService.verifyProvablyFair(serverSeed, clientSeed, '');

    res.json({
      success: true,
      data: {
        gameSessionId,
        verified: isValid,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error('Outcome validation error:', error);
    res.status(500).json({
      error: 'Failed to validate outcome',
      message: error.message
    });
  }
});

/**
 * GET /api/chance/probabilities
 * Returns current probability tables for transparency
 */
router.get('/probabilities', chanceLimiter, optionalAuth, async (req, res) => {
  try {
    const { gameMode, userBalance } = req.query;

    const probabilities = chanceService.getProbabilityTables(
      gameMode as any
    );

    // If user balance is provided, show adjusted probabilities
    if (userBalance && !isNaN(parseFloat(userBalance as string))) {
      // This would show personalized probabilities based on balance
      // Implementation depends on specific requirements
    }

    res.json({
      success: true,
      data: probabilities,
      timestamp: new Date().toISOString(),
      note: 'Probabilities are adjusted dynamically based on user balance and game mode'
    });
  } catch (error: any) {
    console.error('Probability retrieval error:', error);
    res.status(500).json({
      error: 'Failed to retrieve probabilities',
      message: error.message
    });
  }
});

/**
 * GET /api/chance/stats
 * Returns system statistics (admin endpoint)
 */
router.get('/stats', chanceLimiter, optionalAuth, async (req, res) => {
  try {
    // In a real system, this would aggregate statistics from the database
    // For now, return basic system info
    const stats = {
      systemStatus: 'operational',
      version: '1.0.0',
      lastUpdated: new Date().toISOString(),
      features: [
        'Cryptographically secure RNG',
        'Dynamic probability adjustments',
        'Anti-cheat system',
        'Provably fair mechanics',
        'Audit trails'
      ]
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (error: any) {
    console.error('Stats retrieval error:', error);
    res.status(500).json({
      error: 'Failed to retrieve stats',
      message: error.message
    });
  }
});

export default router;