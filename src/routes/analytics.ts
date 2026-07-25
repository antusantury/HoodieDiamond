import express from 'express';
import { UserAnalyticsService } from '../services/UserAnalyticsService';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();
const analyticsService = UserAnalyticsService.getInstance();

// Get user behavior metrics
router.get('/user/:userId/metrics', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const metrics = analyticsService.getUserBehaviorMetrics(userId);

    if (!metrics) {
      return res.status(404).json({ error: 'User metrics not found' });
    }

    res.json(metrics);
  } catch (error) {
    console.error('Error fetching user metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get analytics summary
router.get('/summary', authenticateToken, async (req, res) => {
  try {
    const summary = analyticsService.getAnalyticsSummary();
    res.json(summary);
  } catch (error) {
    console.error('Error fetching analytics summary:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user retention data
router.get('/retention', authenticateToken, async (req, res) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const retentionData = analyticsService.getUserRetentionData(days);
    res.json(retentionData);
  } catch (error) {
    console.error('Error fetching retention data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get top user actions
router.get('/actions/top', authenticateToken, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const topActions = analyticsService.getTopActions(limit);
    res.json({ actions: topActions });
  } catch (error) {
    console.error('Error fetching top actions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record user action (for client-side tracking)
router.post('/user/:userId/action', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { action, metadata, sessionId, deviceInfo } = req.body;

    if (!action) {
      return res.status(400).json({ error: 'Action is required' });
    }

    analyticsService.recordUserAction({
      userId,
      action,
      timestamp: new Date(),
      metadata,
      sessionId,
      deviceInfo
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error recording user action:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record game event
router.post('/game/:gameId/event', authenticateToken, async (req, res) => {
  try {
    const { gameId } = req.params;
    const { userId, eventType, data, sessionId } = req.body;

    if (!userId || !eventType) {
      return res.status(400).json({ error: 'User ID and event type are required' });
    }

    analyticsService.recordGameEvent(userId, eventType, gameId, data, sessionId);

    res.json({ success: true });
  } catch (error) {
    console.error('Error recording game event:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start user session
router.post('/session/start', authenticateToken, async (req, res) => {
  try {
    const { userId, sessionId, deviceInfo } = req.body;

    if (!userId || !sessionId || !deviceInfo) {
      return res.status(400).json({ error: 'User ID, session ID, and device info are required' });
    }

    analyticsService.startUserSession(userId, sessionId, deviceInfo);

    res.json({ success: true });
  } catch (error) {
    console.error('Error starting user session:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// End user session
router.post('/session/:sessionId/end', authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.params;

    analyticsService.endUserSession(sessionId);

    res.json({ success: true });
  } catch (error) {
    console.error('Error ending user session:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;