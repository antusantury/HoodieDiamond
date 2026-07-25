import express from 'express';
import { authenticateToken } from '../middleware/auth';
import MarketplaceListing from '../models/MarketplaceListing';
import User from '../models/User';

const router = express.Router();

// Advanced marketplace search with filters
router.get('/search', async (req, res) => {
  try {
    const {
      query,
      category,
      rarity,
      condition,
      listing_type,
      currency,
      min_price,
      max_price,
      tags,
      featured,
      sort_by = 'created_at',
      sort_order = 'desc',
      page = 1,
      limit = 20
    } = req.query;

    let filter: any = { status: 'active' };

    // Text search
    if (query) {
      filter.$text = { $search: query };
    }

    // Category filter
    if (category) {
      filter['item.category'] = category;
    }

    // Rarity filter
    if (rarity) {
      filter['item.rarity'] = rarity;
    }

    // Condition filter
    if (condition) {
      filter.condition = condition;
    }

    // Listing type filter
    if (listing_type) {
      filter.listing_type = listing_type;
    }

    // Currency filter
    if (currency) {
      filter.currency = currency;
    }

    // Price range filter
    if (min_price || max_price) {
      filter.price_per_unit = {};
      if (min_price) filter.price_per_unit.$gte = parseFloat(min_price as string);
      if (max_price) filter.price_per_unit.$lte = parseFloat(max_price as string);
    }

    // Tags filter
    if (tags) {
      const tagArray = (tags as string).split(',');
      filter.tags = { $in: tagArray };
    }

    // Featured filter
    if (featured === 'true') {
      filter.featured = true;
    }

    // Sorting
    const sortOptions: any = {};
    sortOptions[sort_by as string] = sort_order === 'desc' ? -1 : 1;

    // If sorting by relevance and text search is used
    if (sort_by === 'relevance' && query) {
      sortOptions.score = { $meta: 'textScore' };
    }

    const listings = await MarketplaceListing.find(filter)
      .populate('item_id', 'name description rarity category image_url')
      .populate('seller_id', 'username')
      .sort(sortOptions)
      .limit(parseInt(limit as string))
      .skip((parseInt(page as string) - 1) * parseInt(limit as string));

    const total = await MarketplaceListing.countDocuments(filter);

    res.json({
      listings,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        pages: Math.ceil(total / parseInt(limit as string))
      }
    });
  } catch (error) {
    console.error('Error searching marketplace:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get featured listings
router.get('/featured', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const listings = await MarketplaceListing.find({
      status: 'active',
      featured: true
    })
      .populate('item_id', 'name description rarity category image_url')
      .populate('seller_id', 'username')
      .sort({ priority_score: -1, created_at: -1 })
      .limit(parseInt(limit as string));

    res.json({ listings });
  } catch (error) {
    console.error('Error fetching featured listings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get trending listings (based on view/favorite count)
router.get('/trending', async (req, res) => {
  try {
    const { limit = 10, timeframe = '7d' } = req.query;

    // Calculate date threshold
    const now = new Date();
    let threshold = new Date();

    switch (timeframe) {
      case '1d':
        threshold.setDate(now.getDate() - 1);
        break;
      case '7d':
        threshold.setDate(now.getDate() - 7);
        break;
      case '30d':
        threshold.setDate(now.getDate() - 30);
        break;
      default:
        threshold.setDate(now.getDate() - 7);
    }

    const listings = await MarketplaceListing.find({
      status: 'active',
      created_at: { $gte: threshold }
    })
      .populate('item_id', 'name description rarity category image_url')
      .populate('seller_id', 'username')
      .sort({ view_count: -1, favorite_count: -1, created_at: -1 })
      .limit(parseInt(limit as string));

    res.json({ listings });
  } catch (error) {
    console.error('Error fetching trending listings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Place bid on auction listing
router.post('/:listingId/bid', authenticateToken, async (req, res) => {
  try {
    const { listingId } = req.params;
    const { bidAmount, userId } = req.body;

    const listing = await MarketplaceListing.findById(listingId);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    if (listing.listing_type !== 'auction') {
      return res.status(400).json({ error: 'This listing is not an auction' });
    }

    if (listing.auction_end_time && new Date() > listing.auction_end_time) {
      return res.status(400).json({ error: 'Auction has ended' });
    }

    const currentBid = listing.auction_current_bid || listing.auction_start_price || 0;
    if (bidAmount <= currentBid) {
      return res.status(400).json({ error: 'Bid must be higher than current bid' });
    }

    // Check if user has enough balance
    const user = await User.findById(userId);
    if (!user || user.balance < bidAmount) {
      return res.status(400).json({ error: 'Insufficient balance' });
    }

    listing.auction_current_bid = bidAmount;
    listing.auction_winner = userId;
    await listing.save();

    res.json({ success: true, newBid: bidAmount });
  } catch (error) {
    console.error('Error placing bid:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add listing to favorites
router.post('/:listingId/favorite', authenticateToken, async (req, res) => {
  try {
    const { listingId } = req.params;
    const { userId } = req.body;

    const listing = await MarketplaceListing.findById(listingId);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    // In a real implementation, you'd have a separate favorites collection
    // For now, we'll just increment the favorite count
    listing.favorite_count += 1;
    await listing.save();

    res.json({ success: true });
  } catch (error) {
    console.error('Error adding to favorites:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Increment view count
router.post('/:listingId/view', async (req, res) => {
  try {
    const { listingId } = req.params;

    await MarketplaceListing.findByIdAndUpdate(listingId, {
      $inc: { view_count: 1 }
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error incrementing view count:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get marketplace statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await MarketplaceListing.aggregate([
      { $match: { status: 'active' } },
      {
        $group: {
          _id: null,
          totalListings: { $sum: 1 },
          averagePrice: { $avg: '$price_per_unit' },
          totalValue: { $sum: '$total_price' },
          listingsByType: {
            $push: '$listing_type'
          },
          listingsByCurrency: {
            $push: '$currency'
          },
          featuredCount: {
            $sum: { $cond: ['$featured', 1, 0] }
          }
        }
      },
      {
        $project: {
          totalListings: 1,
          averagePrice: { $round: ['$averagePrice', 2] },
          totalValue: { $round: ['$totalValue', 2] },
          listingTypeBreakdown: {
            $reduce: {
              input: '$listingsByType',
              initialValue: {},
              in: {
                $mergeObjects: [
                  '$$value',
                  { ['$$this']: { $add: [{ $getField: { field: '$$this', input: '$$value' } }, 1] } }
                ]
              }
            }
          },
          currencyBreakdown: {
            $reduce: {
              input: '$listingsByCurrency',
              initialValue: {},
              in: {
                $mergeObjects: [
                  '$$value',
                  { ['$$this']: { $add: [{ $getField: { field: '$$this', input: '$$value' } }, 1] } }
                ]
              }
            }
          },
          featuredCount: 1
        }
      }
    ]);

    if (stats.length === 0) {
      return res.json({
        totalListings: 0,
        averagePrice: 0,
        totalValue: 0,
        listingTypeBreakdown: {},
        currencyBreakdown: {},
        featuredCount: 0
      });
    }

    res.json(stats[0]);
  } catch (error) {
    console.error('Error fetching marketplace stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's marketplace activity
router.get('/user/:userId/activity', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { type = 'all' } = req.query; // 'selling', 'buying', 'all'

    let matchCondition: any = {};

    if (type === 'selling') {
      matchCondition.seller_id = userId;
    } else if (type === 'buying') {
      matchCondition.buyer_id = userId;
    } else {
      matchCondition.$or = [
        { seller_id: userId },
        { buyer_id: userId }
      ];
    }

    const activities = await MarketplaceListing.find(matchCondition)
      .populate('item_id', 'name description rarity category image_url')
      .populate('seller_id', 'username')
      .populate('buyer_id', 'username')
      .sort({ updated_at: -1 })
      .limit(50);

    res.json({ activities });
  } catch (error) {
    console.error('Error fetching user marketplace activity:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;