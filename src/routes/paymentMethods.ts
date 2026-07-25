import express from 'express';
import { authenticateToken } from '../middleware/auth';
import PaymentMethod from '../models/PaymentMethod';

const router = express.Router();

// Get available payment methods
router.get('/available', async (req, res) => {
  try {
    const { region, currency } = req.query;

    let query: any = { is_active: true };

    // Filter by region if specified
    if (region) {
      query.$or = [
        { region_restrictions: { $exists: false } },
        { region_restrictions: { $size: 0 } },
        { region_restrictions: region }
      ];
    }

    // Filter by currency if specified
    if (currency) {
      query.supported_currencies = currency;
    }

    const methods = await PaymentMethod.find(query).select(
      'type fees limits supported_currencies region_restrictions'
    );

    // Group by type for easier frontend consumption
    const groupedMethods = methods.reduce((acc, method) => {
      if (!acc[method.type]) {
        acc[method.type] = [];
      }
      acc[method.type].push(method);
      return acc;
    }, {} as Record<string, any[]>);

    res.json({ paymentMethods: groupedMethods });
  } catch (error) {
    console.error('Error fetching available payment methods:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's payment methods
router.get('/user/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    const methods = await PaymentMethod.find({ user_id: userId })
      .select('-details.card_number -details.account_number -details.routing_number -details.iban')
      .sort({ is_default: -1, last_used_at: -1 });

    res.json({ paymentMethods: methods });
  } catch (error) {
    console.error('Error fetching user payment methods:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add new payment method
router.post('/user/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const methodData = req.body;

    // Validate required fields
    if (!methodData.type || !methodData.provider_payment_id) {
      return res.status(400).json({ error: 'Payment method type and provider ID are required' });
    }

    // Check if payment method type is supported
    const supportedTypes = [
      'stripe', 'paypal', 'ton', 'bank_transfer',
      'crypto', 'apple_pay', 'google_pay', 'venmo', 'cash_app', 'zelle'
    ];

    if (!supportedTypes.includes(methodData.type)) {
      return res.status(400).json({ error: 'Unsupported payment method type' });
    }

    const newMethod = new PaymentMethod({
      user_id: userId,
      ...methodData
    });

    await newMethod.save();

    res.status(201).json({ paymentMethod: newMethod });
  } catch (error) {
    console.error('Error adding payment method:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update payment method
router.put('/:methodId', authenticateToken, async (req, res) => {
  try {
    const { methodId } = req.params;
    const updates = req.body;

    // Prevent updating sensitive fields
    delete updates.user_id;
    delete updates.provider_payment_id;

    const updatedMethod = await PaymentMethod.findByIdAndUpdate(
      methodId,
      updates,
      { new: true }
    );

    if (!updatedMethod) {
      return res.status(404).json({ error: 'Payment method not found' });
    }

    res.json({ paymentMethod: updatedMethod });
  } catch (error) {
    console.error('Error updating payment method:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete payment method
router.delete('/:methodId', authenticateToken, async (req, res) => {
  try {
    const { methodId } = req.params;

    const deletedMethod = await PaymentMethod.findByIdAndDelete(methodId);

    if (!deletedMethod) {
      return res.status(404).json({ error: 'Payment method not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting payment method:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Set default payment method
router.post('/:methodId/default', authenticateToken, async (req, res) => {
  try {
    const { methodId } = req.params;

    // First, unset all default methods for this user
    const method = await PaymentMethod.findById(methodId);
    if (!method) {
      return res.status(404).json({ error: 'Payment method not found' });
    }

    await PaymentMethod.updateMany(
      { user_id: method.user_id },
      { is_default: false }
    );

    // Set this method as default
    method.is_default = true;
    await method.save();

    res.json({ success: true });
  } catch (error) {
    console.error('Error setting default payment method:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get payment method statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const stats = await PaymentMethod.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          activeCount: {
            $sum: { $cond: ['$is_active', 1, 0] }
          },
          defaultCount: {
            $sum: { $cond: ['$is_default', 1, 0] }
          }
        }
      },
      {
        $project: {
          type: '$_id',
          totalMethods: '$count',
          activeMethods: '$activeCount',
          defaultMethods: '$defaultCount',
          _id: 0
        }
      }
    ]);

    res.json({ stats });
  } catch (error) {
    console.error('Error fetching payment method stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Verify payment method (admin endpoint)
router.post('/:methodId/verify', authenticateToken, async (req, res) => {
  try {
    const { methodId } = req.params;
    const { verified } = req.body;

    const method = await PaymentMethod.findById(methodId);
    if (!method) {
      return res.status(404).json({ error: 'Payment method not found' });
    }

    method.is_verified = verified;
    if (verified) {
      method.verification_attempts = 0;
    }

    await method.save();

    res.json({ success: true });
  } catch (error) {
    console.error('Error verifying payment method:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;