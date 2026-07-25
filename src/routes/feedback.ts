import express from 'express';
import { UserFeedbackService } from '../services/UserFeedbackService';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();
const feedbackService = UserFeedbackService.getInstance();

// Submit feedback
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.body; // From auth middleware
    const feedbackData = req.body;

    const feedbackId = await feedbackService.submitFeedback(userId, feedbackData);

    res.status(201).json({ feedbackId });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's feedback
router.get('/user/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 20 } = req.query;

    const feedback = await feedbackService.getUserFeedback(userId, parseInt(limit as string));

    res.json({ feedback });
  } catch (error) {
    console.error('Error fetching user feedback:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Vote on feedback
router.post('/:feedbackId/vote', authenticateToken, async (req, res) => {
  try {
    const { feedbackId } = req.params;
    const { userId, voteType } = req.body;

    await feedbackService.voteOnFeedback(feedbackId, userId, voteType);

    res.json({ success: true });
  } catch (error) {
    console.error('Error voting on feedback:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update feedback status (admin only)
router.put('/:feedbackId/status', authenticateToken, async (req, res) => {
  try {
    const { feedbackId } = req.params;
    const { status, adminId, resolution, internalNotes } = req.body;

    await feedbackService.updateFeedbackStatus(feedbackId, status, adminId, resolution, internalNotes);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating feedback status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get feedback statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate, category } = req.query;

    const stats = await feedbackService.getFeedbackStats(
      startDate ? new Date(startDate as string) : undefined,
      endDate ? new Date(endDate as string) : undefined,
      category as string
    );

    res.json(stats);
  } catch (error) {
    console.error('Error fetching feedback stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get public feedback (top voted, resolved, etc.)
router.get('/public', async (req, res) => {
  try {
    const { type = 'top_voted', limit = 10 } = req.query;

    let sortOptions: any = { upvotes: -1 };
    let filter: any = { status: { $ne: 'duplicate' } };

    switch (type) {
      case 'recent':
        sortOptions = { created_at: -1 };
        break;
      case 'resolved':
        filter.status = 'resolved';
        sortOptions = { resolved_at: -1 };
        break;
      case 'open':
        filter.status = 'open';
        sortOptions = { upvotes: -1 };
        break;
      case 'top_voted':
      default:
        sortOptions = { upvotes: -1 };
        break;
    }

    const feedback = await require('../models/UserFeedback').default
      .find(filter)
      .sort(sortOptions)
      .limit(parseInt(limit as string))
      .populate('user_id', 'username')
      .select('title description type category rating upvotes downvotes status created_at resolved_at');

    res.json({ feedback });
  } catch (error) {
    console.error('Error fetching public feedback:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Search feedback
router.get('/search', authenticateToken, async (req, res) => {
  try {
    const { query, type, category, status, limit = 20, page = 1 } = req.query;

    let filter: any = {};

    if (query) {
      filter.$text = { $search: query };
    }

    if (type) {
      filter.type = type;
    }

    if (category) {
      filter.category = category;
    }

    if (status) {
      filter.status = status;
    }

    const feedback = await require('../models/UserFeedback').default
      .find(filter)
      .sort({ created_at: -1 })
      .limit(parseInt(limit as string))
      .skip((parseInt(page as string) - 1) * parseInt(limit as string))
      .populate('user_id', 'username')
      .populate('assigned_to', 'username')
      .populate('resolved_by', 'username');

    const total = await require('../models/UserFeedback').default.countDocuments(filter);

    res.json({
      feedback,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        pages: Math.ceil(total / parseInt(limit as string))
      }
    });
  } catch (error) {
    console.error('Error searching feedback:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get feedback categories and types (for forms)
router.get('/metadata', async (req, res) => {
  try {
    const metadata = {
      types: [
        { value: 'bug_report', label: 'Bug Report' },
        { value: 'feature_request', label: 'Feature Request' },
        { value: 'general_feedback', label: 'General Feedback' },
        { value: 'rating', label: 'Rating' },
        { value: 'complaint', label: 'Complaint' },
        { value: 'suggestion', label: 'Suggestion' }
      ],
      categories: [
        { value: 'gameplay', label: 'Gameplay' },
        { value: 'ui_ux', label: 'UI/UX' },
        { value: 'performance', label: 'Performance' },
        { value: 'payment', label: 'Payment' },
        { value: 'marketplace', label: 'Marketplace' },
        { value: 'mobile', label: 'Mobile' },
        { value: 'other', label: 'Other' }
      ],
      severities: [
        { value: 'low', label: 'Low' },
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' },
        { value: 'critical', label: 'Critical' }
      ],
      statuses: [
        { value: 'open', label: 'Open' },
        { value: 'in_review', label: 'In Review' },
        { value: 'resolved', label: 'Resolved' },
        { value: 'closed', label: 'Closed' },
        { value: 'duplicate', label: 'Duplicate' }
      ]
    };

    res.json(metadata);
  } catch (error) {
    console.error('Error fetching feedback metadata:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;