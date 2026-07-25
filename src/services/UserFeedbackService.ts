import { MonitoringService } from './MonitoringService';
import UserFeedback from '../models/UserFeedback';
import User from '../models/User';

export interface FeedbackStats {
  totalFeedback: number;
  openFeedback: number;
  resolvedFeedback: number;
  averageRating: number;
  feedbackByType: Record<string, number>;
  feedbackByCategory: Record<string, number>;
  feedbackByStatus: Record<string, number>;
  topIssues: Array<{
    title: string;
    count: number;
    upvotes: number;
  }>;
  responseTime: {
    average: number;
    median: number;
  };
}

export interface FeedbackAnalysis {
  sentiment: 'positive' | 'neutral' | 'negative';
  urgency: 'low' | 'medium' | 'high' | 'critical';
  suggestedActions: string[];
  relatedFeedback: string[];
  priority: number; // 1-10
}

export class UserFeedbackService {
  private static instance: UserFeedbackService;
  private monitoringService: MonitoringService;

  private constructor() {
    this.monitoringService = MonitoringService.getInstance();
  }

  public static getInstance(): UserFeedbackService {
    if (!UserFeedbackService.instance) {
      UserFeedbackService.instance = new UserFeedbackService();
    }
    return UserFeedbackService.instance;
  }

  public async submitFeedback(
    userId: string,
    feedbackData: {
      type: string;
      category: string;
      title: string;
      description: string;
      severity?: string;
      rating?: number;
      attachments?: string[];
      device_info?: any;
      game_context?: any;
      tags?: string[];
    }
  ): Promise<string> {
    try {
      const feedback = new UserFeedback({
        user_id: userId,
        ...feedbackData,
        status: 'open'
      });

      await feedback.save();

      // Analyze feedback for automated actions
      const analysis = await this.analyzeFeedback(feedback);
      await this.applyAutomatedActions(feedback, analysis);

      this.monitoringService.captureMessage(
        `New user feedback submitted: ${feedback.type}`,
        'info',
        {
          feedbackId: feedback._id,
          type: feedback.type,
          category: feedback.category,
          userId
        }
      );

      return feedback._id.toString();
    } catch (error) {
      console.error('Error submitting feedback:', error);
      this.monitoringService.recordError(error as Error, { userId, operation: 'submit_feedback' });
      throw error;
    }
  }

  public async updateFeedbackStatus(
    feedbackId: string,
    status: string,
    adminId: string,
    resolution?: string,
    internalNotes?: string
  ): Promise<void> {
    try {
      const updateData: any = {
        status,
        updated_at: new Date()
      };

      if (status === 'resolved' || status === 'closed') {
        updateData.resolved_at = new Date();
        updateData.resolved_by = adminId;
        if (resolution) updateData.resolution = resolution;
      }

      if (internalNotes) {
        updateData.internal_notes = internalNotes;
      }

      await UserFeedback.findByIdAndUpdate(feedbackId, updateData);

      this.monitoringService.captureMessage(
        `Feedback status updated: ${status}`,
        'info',
        { feedbackId, status, adminId }
      );
    } catch (error) {
      console.error('Error updating feedback status:', error);
      throw error;
    }
  }

  public async voteOnFeedback(feedbackId: string, userId: string, voteType: 'up' | 'down'): Promise<void> {
    try {
      const feedback = await UserFeedback.findById(feedbackId);
      if (!feedback) {
        throw new Error('Feedback not found');
      }

      // Remove existing vote if any
      const existingVote = feedback.user_votes.get(userId);
      if (existingVote) {
        if (existingVote === 'up') feedback.upvotes--;
        else feedback.downvotes--;
      }

      // Add new vote
      feedback.user_votes.set(userId, voteType);
      if (voteType === 'up') feedback.upvotes++;
      else feedback.downvotes++;

      await feedback.save();

      this.monitoringService.recordUserAction('feedback_vote', userId, {
        feedbackId,
        voteType
      });
    } catch (error) {
      console.error('Error voting on feedback:', error);
      throw error;
    }
  }

  public async getFeedbackStats(
    startDate?: Date,
    endDate?: Date,
    category?: string
  ): Promise<FeedbackStats> {
    try {
      const matchConditions: any = {};
      if (startDate || endDate) {
        matchConditions.created_at = {};
        if (startDate) matchConditions.created_at.$gte = startDate;
        if (endDate) matchConditions.created_at.$lte = endDate;
      }
      if (category) {
        matchConditions.category = category;
      }

      const stats = await UserFeedback.aggregate([
        { $match: matchConditions },
        {
          $group: {
            _id: null,
            totalFeedback: { $sum: 1 },
            openFeedback: {
              $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] }
            },
            resolvedFeedback: {
              $sum: { $cond: [{ $in: ['$status', ['resolved', 'closed']] }, 1, 0] }
            },
            averageRating: { $avg: '$rating' },
            feedbackByType: {
              $push: '$type'
            },
            feedbackByCategory: {
              $push: '$category'
            },
            feedbackByStatus: {
              $push: '$status'
            },
            allTitles: { $push: '$title' },
            allUpvotes: { $push: '$upvotes' }
          }
        },
        {
          $project: {
            totalFeedback: 1,
            openFeedback: 1,
            resolvedFeedback: 1,
            averageRating: { $round: ['$averageRating', 2] },
            feedbackByType: {
              $reduce: {
                input: '$feedbackByType',
                initialValue: {},
                in: {
                  $mergeObjects: [
                    '$$value',
                    { ['$$this']: { $add: [{ $getField: { field: '$$this', input: '$$value' } }, 1] } }
                  ]
                }
              }
            },
            feedbackByCategory: {
              $reduce: {
                input: '$feedbackByCategory',
                initialValue: {},
                in: {
                  $mergeObjects: [
                    '$$value',
                    { ['$$this']: { $add: [{ $getField: { field: '$$this', input: '$$value' } }, 1] } }
                  ]
                }
              }
            },
            feedbackByStatus: {
              $reduce: {
                input: '$feedbackByStatus',
                initialValue: {},
                in: {
                  $mergeObjects: [
                    '$$value',
                    { ['$$this']: { $add: [{ $getField: { field: '$$this', input: '$$value' } }, 1] } }
                  ]
                }
              }
            }
          }
        }
      ]);

      if (stats.length === 0) {
        return {
          totalFeedback: 0,
          openFeedback: 0,
          resolvedFeedback: 0,
          averageRating: 0,
          feedbackByType: {},
          feedbackByCategory: {},
          feedbackByStatus: {},
          topIssues: [],
          responseTime: { average: 0, median: 0 }
        };
      }

      const result = stats[0];

      // Get top issues (simplified)
      const topIssues = await UserFeedback.find(matchConditions)
        .sort({ upvotes: -1 })
        .limit(10)
        .select('title upvotes')
        .then(issues => issues.map(i => ({
          title: i.title,
          count: 1, // Simplified
          upvotes: i.upvotes
        })));

      // Calculate response time (simplified)
      const resolvedFeedback = await UserFeedback.find({
        ...matchConditions,
        status: { $in: ['resolved', 'closed'] },
        resolved_at: { $exists: true }
      }).select('created_at resolved_at');

      const responseTimes = resolvedFeedback.map(f =>
        f.resolved_at!.getTime() - f.created_at.getTime()
      );

      const averageResponseTime = responseTimes.length > 0
        ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
        : 0;

      const sortedTimes = responseTimes.sort((a, b) => a - b);
      const medianResponseTime = sortedTimes.length > 0
        ? sortedTimes[Math.floor(sortedTimes.length / 2)]
        : 0;

      return {
        ...result,
        topIssues,
        responseTime: {
          average: Math.round(averageResponseTime / (1000 * 60 * 60)), // hours
          median: Math.round(medianResponseTime / (1000 * 60 * 60)) // hours
        }
      };
    } catch (error) {
      console.error('Error getting feedback stats:', error);
      throw error;
    }
  }

  public async getUserFeedback(userId: string, limit: number = 20): Promise<any[]> {
    try {
      const feedback = await UserFeedback.find({ user_id: userId })
        .sort({ created_at: -1 })
        .limit(limit)
        .populate('assigned_to', 'username')
        .populate('resolved_by', 'username');

      return feedback.map(f => ({
        id: f._id,
        type: f.type,
        category: f.category,
        title: f.title,
        description: f.description,
        status: f.status,
        rating: f.rating,
        upvotes: f.upvotes,
        downvotes: f.downvotes,
        created_at: f.created_at,
        resolved_at: f.resolved_at,
        assigned_to: f.assigned_to,
        resolved_by: f.resolved_by,
        resolution: f.resolution
      }));
    } catch (error) {
      console.error('Error getting user feedback:', error);
      throw error;
    }
  }

  private async analyzeFeedback(feedback: any): Promise<FeedbackAnalysis> {
    // Simple sentiment analysis based on keywords and rating
    let sentiment: 'positive' | 'neutral' | 'negative' = 'neutral';
    let urgency: 'low' | 'medium' | 'high' | 'critical' = 'low';
    const suggestedActions: string[] = [];
    const relatedFeedback: string[] = [];
    let priority = 5;

    // Analyze based on type and content
    if (feedback.rating) {
      if (feedback.rating >= 4) sentiment = 'positive';
      else if (feedback.rating <= 2) sentiment = 'negative';
    }

    // Determine urgency based on type and severity
    if (feedback.type === 'bug_report') {
      urgency = feedback.severity === 'critical' ? 'critical' : 'high';
      suggestedActions.push('Assign to development team');
      priority = feedback.severity === 'critical' ? 10 : 8;
    } else if (feedback.type === 'complaint') {
      urgency = 'high';
      suggestedActions.push('Escalate to customer support');
      priority = 8;
    } else if (feedback.type === 'feature_request') {
      urgency = 'medium';
      suggestedActions.push('Add to product roadmap consideration');
      priority = 6;
    }

    // Find related feedback
    const related = await UserFeedback.find({
      category: feedback.category,
      type: feedback.type,
      _id: { $ne: feedback._id },
      created_at: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Last 30 days
    }).limit(5).select('_id title');

    relatedFeedback.push(...related.map(r => r._id.toString()));

    return {
      sentiment,
      urgency,
      suggestedActions,
      relatedFeedback,
      priority
    };
  }

  private async applyAutomatedActions(feedback: any, analysis: FeedbackAnalysis): Promise<void> {
    // Auto-assign based on category and urgency
    if (analysis.urgency === 'critical') {
      // In a real system, you'd have logic to assign to on-call admin
      feedback.priority = 'urgent';
      await feedback.save();
    }

    // Auto-tag based on content analysis
    const autoTags = [];
    if (feedback.description.toLowerCase().includes('crash')) {
      autoTags.push('crash');
    }
    if (feedback.description.toLowerCase().includes('slow')) {
      autoTags.push('performance');
    }

    if (autoTags.length > 0) {
      feedback.tags.push(...autoTags);
      await feedback.save();
    }
  }
}