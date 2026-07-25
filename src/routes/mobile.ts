import express from 'express';
import { MobileOptimizationService } from '../services/MobileOptimizationService';
import { authenticateToken } from '../middleware/auth';
import { mobileDetection, requireMobile } from '../middleware/mobileDetection';

const router = express.Router();
const mobileService = MobileOptimizationService.getInstance();

// Apply mobile detection to all routes
router.use(mobileDetection);

// Get mobile optimization config
router.get('/config', (req, res) => {
  try {
    const config = mobileService.getConfig();
    res.json({ config, device: req.mobile });
  } catch (error) {
    console.error('Error fetching mobile config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update mobile optimization config (admin)
router.put('/config', authenticateToken, (req, res) => {
  try {
    const newConfig = req.body;
    mobileService.updateConfig(newConfig);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating mobile config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user mobile preferences
router.get('/preferences/:userId', authenticateToken, (req, res) => {
  try {
    const { userId } = req.params;
    const preferences = mobileService.getUserPreferences(userId);

    if (!preferences) {
      return res.status(404).json({ error: 'User preferences not found' });
    }

    res.json({ preferences });
  } catch (error) {
    console.error('Error fetching user preferences:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user mobile preferences
router.put('/preferences/:userId', authenticateToken, (req, res) => {
  try {
    const { userId } = req.params;
    const preferences = req.body;

    mobileService.updateUserPreferences(userId, preferences);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating user preferences:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get optimized content for mobile
router.post('/optimize/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const { contentType, content } = req.body;

    const optimizedContent = mobileService.getOptimizedContent(userId, contentType, content);

    res.json({ optimizedContent });
  } catch (error) {
    console.error('Error optimizing content:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record mobile performance metrics
router.post('/performance/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const { platform, loadTime, memoryUsage, batteryImpact, networkRequests, cacheHitRate, errorRate } = req.body;

    if (!req.mobile?.platform || req.mobile.platform === 'other') {
      return res.status(400).json({ error: 'Valid mobile platform required' });
    }

    mobileService.recordPerformanceMetrics(sessionId, req.mobile.platform, {
      loadTime,
      memoryUsage,
      batteryImpact,
      networkRequests,
      cacheHitRate,
      errorRate
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error recording performance metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get mobile performance analytics
router.get('/analytics/performance', authenticateToken, (req, res) => {
  try {
    const { platform } = req.query;
    const analytics = mobileService.getPerformanceAnalytics(platform as any);
    res.json({ analytics });
  } catch (error) {
    console.error('Error fetching performance analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Optimize image for mobile
router.get('/optimize/image', (req, res) => {
  try {
    const { url, userId } = req.query;

    if (!url || !userId) {
      return res.status(400).json({ error: 'Image URL and user ID required' });
    }

    const optimizedUrl = mobileService.optimizeImageForMobile(url as string, userId as string);

    res.json({ optimizedUrl });
  } catch (error) {
    console.error('Error optimizing image:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check if offline mode should be enabled
router.get('/offline/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const shouldEnableOffline = mobileService.shouldEnableOfflineMode(userId);
    res.json({ enableOffline: shouldEnableOffline });
  } catch (error) {
    console.error('Error checking offline mode:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get adaptive UI settings
router.get('/ui/adaptive/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const uiSettings = mobileService.getAdaptiveUISettings(userId);
    res.json({ uiSettings });
  } catch (error) {
    console.error('Error fetching adaptive UI settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mobile-only endpoints
router.get('/exclusive', requireMobile, (req, res) => {
  try {
    res.json({
      message: 'Mobile exclusive content',
      platform: req.mobile?.platform,
      features: ['Touch gestures', 'Native notifications', 'Offline support']
    });
  } catch (error) {
    console.error('Error accessing mobile exclusive content:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get mobile-specific game recommendations
router.get('/recommendations/:userId', requireMobile, (req, res) => {
  try {
    const { userId } = req.params;
    const preferences = mobileService.getUserPreferences(userId);

    const recommendations = {
      gameModes: ['tournament', 'seasonal'], // Mobile-friendly modes
      features: ['touch_controls', 'quick_matches', 'offline_play'],
      platform: preferences?.preferredPlatform || req.mobile?.platform,
      screenOptimized: true
    };

    res.json({ recommendations });
  } catch (error) {
    console.error('Error fetching mobile recommendations:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;