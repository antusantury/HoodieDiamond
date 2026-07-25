import express from 'express';
import { BalanceVerificationService } from '../services/BalanceVerificationService';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();
const balanceService = BalanceVerificationService.getInstance();

// Verify specific user balance
router.get('/user/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const result = await balanceService.verifyUserBalance(userId);
    res.json(result);
  } catch (error) {
    console.error('Error verifying user balance:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Run full balance audit
router.get('/audit', authenticateToken, async (req, res) => {
  try {
    const report = await balanceService.verifyAllBalances();
    res.json(report);
  } catch (error) {
    console.error('Error running balance audit:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Repair user balance
router.post('/repair/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { expectedBalance } = req.body;

    if (typeof expectedBalance !== 'number') {
      return res.status(400).json({ error: 'Expected balance must be a number' });
    }

    const success = await balanceService.repairBalance(userId, expectedBalance);

    res.json({ success });
  } catch (error) {
    console.error('Error repairing balance:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user balance history
router.get('/history/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50 } = req.query;

    const history = await balanceService.getBalanceHistory(userId, parseInt(limit as string));
    res.json({ history });
  } catch (error) {
    console.error('Error fetching balance history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Validate specific transaction
router.get('/transaction/:transactionId/validate', authenticateToken, async (req, res) => {
  try {
    const { transactionId } = req.params;
    const result = await balanceService.validateTransactionConsistency(transactionId);
    res.json(result);
  } catch (error) {
    console.error('Error validating transaction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get balance verification statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    // Run a quick audit to get current stats
    const report = await balanceService.verifyAllBalances();

    const stats = {
      totalUsers: report.totalUsers,
      balancedUsers: report.balancedUsers,
      unbalancedUsers: report.unbalancedUsers,
      balanceAccuracy: report.totalUsers > 0 ? (report.balancedUsers / report.totalUsers) * 100 : 100,
      totalDiscrepancy: report.totalDiscrepancy,
      averageDiscrepancy: report.averageDiscrepancy,
      issuesByType: report.issuesByType,
      lastAudit: report.generatedAt
    };

    res.json(stats);
  } catch (error) {
    console.error('Error fetching balance stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Bulk balance repair (admin only - be very careful with this)
router.post('/repair/bulk', authenticateToken, async (req, res) => {
  try {
    const { userIds } = req.body;

    if (!Array.isArray(userIds)) {
      return res.status(400).json({ error: 'User IDs must be an array' });
    }

    const results = [];

    for (const userId of userIds) {
      try {
        const verification = await balanceService.verifyUserBalance(userId);

        if (!verification.isBalanced) {
          const success = await balanceService.repairBalance(userId, verification.expectedBalance);
          results.push({
            userId,
            success,
            discrepancy: verification.discrepancy
          });
        } else {
          results.push({
            userId,
            success: true,
            discrepancy: 0
          });
        }
      } catch (error) {
        results.push({
          userId,
          success: false,
          error: (error as Error).message
        });
      }
    }

    res.json({ results });
  } catch (error) {
    console.error('Error performing bulk balance repair:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;