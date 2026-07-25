import express from 'express';
import { GameBalanceService } from '../services/GameBalanceService';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();
const balanceService = GameBalanceService.getInstance();

// Get balance metrics for all game modes or specific mode
router.get('/metrics', authenticateToken, async (req, res) => {
  try {
    const { gameMode } = req.query;
    const metrics = balanceService.getBalanceMetrics(gameMode as string);
    res.json({ metrics });
  } catch (error) {
    console.error('Error fetching balance metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update balance metrics for a game mode
router.post('/metrics/:gameMode', authenticateToken, async (req, res) => {
  try {
    const { gameMode } = req.params;
    const metrics = req.body;

    balanceService.updateGameMetrics(gameMode, metrics);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating balance metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Apply balance adjustment
router.post('/adjustments', authenticateToken, async (req, res) => {
  try {
    const adjustment = req.body;
    const adjustmentId = balanceService.applyBalanceAdjustment(adjustment);
    res.status(201).json({ adjustmentId });
  } catch (error) {
    console.error('Error applying balance adjustment:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record adjustment results
router.post('/adjustments/:adjustmentId/results', authenticateToken, async (req, res) => {
  try {
    const { adjustmentId } = req.params;
    const { observedImpact, metricsDelta, success } = req.body;

    balanceService.recordAdjustmentResults(adjustmentId, observedImpact, metricsDelta, success);

    res.json({ success: true });
  } catch (error) {
    console.error('Error recording adjustment results:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get balance adjustments
router.get('/adjustments', authenticateToken, async (req, res) => {
  try {
    const { gameMode } = req.query;
    const adjustments = balanceService.getBalanceAdjustments(gameMode as string);
    res.json({ adjustments });
  } catch (error) {
    console.error('Error fetching balance adjustments:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get optimization suggestions
router.get('/suggestions', authenticateToken, async (req, res) => {
  try {
    const { gameMode, priority } = req.query;
    const suggestions = balanceService.getOptimizationSuggestions(
      gameMode as string,
      priority as string
    );
    res.json({ suggestions });
  } catch (error) {
    console.error('Error fetching optimization suggestions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Generate balance report
router.get('/report/:gameMode', authenticateToken, async (req, res) => {
  try {
    const { gameMode } = req.params;
    const report = balanceService.generateBalanceReport(gameMode);
    res.json(report);
  } catch (error) {
    console.error('Error generating balance report:', error);
    res.status(404).json({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

// Run optimization analysis
router.post('/optimize/:gameMode', authenticateToken, async (req, res) => {
  try {
    const { gameMode } = req.params;
    const suggestions = balanceService.optimizeGameMode(gameMode);
    res.json({ suggestions });
  } catch (error) {
    console.error('Error running optimization analysis:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;