import express from 'express';
import { ABTestingService } from '../services/ABTestingService';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();
const abTestingService = ABTestingService.getInstance();

// Create a new A/B test
router.post('/tests', authenticateToken, async (req, res) => {
  try {
    const testData = req.body;
    const testId = abTestingService.createTest(testData);
    res.status(201).json({ testId });
  } catch (error) {
    console.error('Error creating A/B test:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start an A/B test
router.post('/tests/:testId/start', authenticateToken, async (req, res) => {
  try {
    const { testId } = req.params;
    const success = abTestingService.startTest(testId);

    if (!success) {
      return res.status(400).json({ error: 'Failed to start test' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error starting A/B test:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// End an A/B test
router.post('/tests/:testId/end', authenticateToken, async (req, res) => {
  try {
    const { testId } = req.params;
    const success = abTestingService.endTest(testId);

    if (!success) {
      return res.status(400).json({ error: 'Failed to end test' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error ending A/B test:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Pause an A/B test
router.post('/tests/:testId/pause', authenticateToken, async (req, res) => {
  try {
    const { testId } = req.params;
    const success = abTestingService.pauseTest(testId);

    if (!success) {
      return res.status(400).json({ error: 'Failed to pause test' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error pausing A/B test:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all tests
router.get('/tests', authenticateToken, async (req, res) => {
  try {
    const tests = abTestingService.getAllTests();
    res.json({ tests });
  } catch (error) {
    console.error('Error fetching A/B tests:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get active tests
router.get('/tests/active', authenticateToken, async (req, res) => {
  try {
    const tests = abTestingService.getActiveTests();
    res.json({ tests });
  } catch (error) {
    console.error('Error fetching active A/B tests:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get test by ID
router.get('/tests/:testId', authenticateToken, async (req, res) => {
  try {
    const { testId } = req.params;
    const tests = abTestingService.getAllTests();
    const test = tests.find(t => t.id === testId);

    if (!test) {
      return res.status(404).json({ error: 'Test not found' });
    }

    res.json(test);
  } catch (error) {
    console.error('Error fetching A/B test:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get test results
router.get('/tests/:testId/results', authenticateToken, async (req, res) => {
  try {
    const { testId } = req.params;
    const results = abTestingService.getTestResults(testId);

    if (!results) {
      return res.status(404).json({ error: 'Test results not found' });
    }

    res.json(results);
  } catch (error) {
    console.error('Error fetching A/B test results:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Assign user to test variant
router.post('/assign/:testId', async (req, res) => {
  try {
    const { testId } = req.params;
    const { userId, userContext } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const variantId = abTestingService.assignUserToVariant(testId, userId, userContext);

    if (!variantId) {
      return res.status(400).json({ error: 'Failed to assign user to test variant' });
    }

    res.json({ variantId });
  } catch (error) {
    console.error('Error assigning user to A/B test:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's test variant
router.get('/variant/:testId/:userId', async (req, res) => {
  try {
    const { testId, userId } = req.params;
    const variantId = abTestingService.getUserVariant(testId, userId);

    if (!variantId) {
      return res.status(404).json({ error: 'User not assigned to test' });
    }

    res.json({ variantId });
  } catch (error) {
    console.error('Error fetching user variant:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record test event
router.post('/event/:testId', async (req, res) => {
  try {
    const { testId } = req.params;
    const { userId, eventType, value, metadata } = req.body;

    if (!userId || !eventType) {
      return res.status(400).json({ error: 'User ID and event type are required' });
    }

    abTestingService.recordTestEvent(testId, userId, eventType, value, metadata);

    res.json({ success: true });
  } catch (error) {
    console.error('Error recording A/B test event:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;