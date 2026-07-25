import express from 'express';
import { authenticateToken } from '../middleware/auth';
import Case from '../models/Case';

const router = express.Router();

// Get available game modes
router.get('/modes', async (req, res) => {
  try {
    const gameModes = [
      {
        id: 'standard',
        name: 'Standard Cases',
        description: 'Classic case opening experience',
        features: ['Basic animations', 'Standard rarities']
      },
      {
        id: 'premium',
        name: 'Premium Cases',
        description: 'Enhanced cases with better rewards',
        features: ['Premium animations', 'Higher value items', 'Bonus multipliers']
      },
      {
        id: 'tournament',
        name: 'Tournament Cases',
        description: 'Competitive cases for tournaments',
        features: ['Tournament points', 'Special rewards', 'Leaderboards']
      },
      {
        id: 'seasonal',
        name: 'Seasonal Cases',
        description: 'Limited time seasonal content',
        features: ['Seasonal themes', 'Time-limited rewards', 'Season passes']
      },
      {
        id: 'limited_time',
        name: 'Limited Time Cases',
        description: 'Special event cases',
        features: ['Unique items', 'Event bonuses', 'Countdown timers']
      }
    ];

    res.json({ gameModes });
  } catch (error) {
    console.error('Error fetching game modes:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get cases by game mode
router.get('/cases/:gameMode', async (req, res) => {
  try {
    const { gameMode } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const cases = await Case.find({
      gameMode,
      active: true
    })
    .populate('itemPool.itemId')
    .sort({ cost: 1 })
    .limit(parseInt(limit as string))
    .skip((parseInt(page as string) - 1) * parseInt(limit as string));

    const total = await Case.countDocuments({ gameMode, active: true });

    res.json({
      cases,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        pages: Math.ceil(total / parseInt(limit as string))
      }
    });
  } catch (error) {
    console.error('Error fetching cases by game mode:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get featured cases for each game mode
router.get('/featured', async (req, res) => {
  try {
    const featuredCases = await Case.aggregate([
      { $match: { active: true } },
      { $sort: { cost: -1 } }, // Sort by highest cost first
      {
        $group: {
          _id: '$gameMode',
          cases: { $push: '$$ROOT' }
        }
      },
      {
        $project: {
          gameMode: '$_id',
          featuredCase: { $arrayElemAt: ['$cases', 0] } // Get the most expensive case
        }
      }
    ]);

    res.json({ featuredCases });
  } catch (error) {
    console.error('Error fetching featured cases:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get game mode statistics
router.get('/stats/:gameMode', async (req, res) => {
  try {
    const { gameMode } = req.params;

    const stats = await Case.aggregate([
      { $match: { gameMode, active: true } },
      {
        $group: {
          _id: null,
          totalCases: { $sum: 1 },
          averageCost: { $avg: '$cost' },
          minCost: { $min: '$cost' },
          maxCost: { $max: '$cost' },
          rarities: {
            $push: '$rarity'
          },
          specialFeatures: {
            $push: '$specialFeatures'
          }
        }
      },
      {
        $project: {
          totalCases: 1,
          averageCost: { $round: ['$averageCost', 2] },
          minCost: 1,
          maxCost: 1,
          rarityDistribution: {
            $reduce: {
              input: '$rarities',
              initialValue: {},
              in: {
                $mergeObjects: [
                  '$$value',
                  { ['$$this']: { $add: [{ $getField: { field: '$$this', input: '$$value' } }, 1] } }
                ]
              }
            }
          },
          specialFeatures: {
            $reduce: {
              input: { $concatArrays: '$specialFeatures' },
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
      return res.status(404).json({ error: 'Game mode not found' });
    }

    res.json({ stats: stats[0] });
  } catch (error) {
    console.error('Error fetching game mode stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin: Create new case with game mode
router.post('/cases', authenticateToken, async (req, res) => {
  try {
    const caseData = req.body;

    // Validate required fields
    if (!caseData.name || !caseData.gameMode || !caseData.itemPool) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const newCase = new Case(caseData);
    await newCase.save();

    res.status(201).json({ case: newCase });
  } catch (error) {
    console.error('Error creating case:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin: Update case game mode features
router.put('/cases/:caseId', authenticateToken, async (req, res) => {
  try {
    const { caseId } = req.params;
    const updates = req.body;

    const updatedCase = await Case.findByIdAndUpdate(
      caseId,
      updates,
      { new: true }
    );

    if (!updatedCase) {
      return res.status(404).json({ error: 'Case not found' });
    }

    res.json({ case: updatedCase });
  } catch (error) {
    console.error('Error updating case:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;