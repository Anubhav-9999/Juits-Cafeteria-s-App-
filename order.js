// routes/order.js
const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const User = require('../models/User');
const MenuItem = require('../models/MenuItem');

// Middleware to authenticate (simplified - use proper JWT middleware)
const authenticate = (req, res, next) => {
  // Add your JWT authentication here
  next();
};

// Create Order
router.post('/create', authenticate, async (req, res) => {
  try {
    const { userId, items, deliveryAddress, totalAmount, deliveryFee, discount } = req.body;

    // Validate items
    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    // Calculate final amount
    const finalAmount = totalAmount + deliveryFee - discount;

    // Prepare order items
    const orderItems = await Promise.all(items.map(async (item) => {
      const menuItem = await MenuItem.findById(item.menuItem);
      return {
        menuItem: item.menuItem,
        name: menuItem.name,
        price: menuItem.price,
        quantity: item.quantity,
        subtotal: menuItem.price * item.quantity
      };
    }));

    // Create order
    const order = new Order({
      user: userId,
      items: orderItems,
      deliveryAddress,
      totalAmount,
      deliveryFee,
      discount,
      finalAmount,
      estimatedDeliveryTime: new Date(Date.now() + 45 * 60000), // 45 minutes
      statusHistory: [{
        status: 'placed',
        note: 'Order placed successfully'
      }]
    });

    await order.save();

    // Update user's orders
    await User.findByIdAndUpdate(userId, {
      $push: { orders: order._id }
    });

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      order: {
        orderId: order.orderId,
        _id: order._id,
        finalAmount: order.finalAmount,
        estimatedDeliveryTime: order.estimatedDeliveryTime
      }
    });
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ 
      error: 'Failed to create order',
      message: error.message 
    });
  }
});

// Get User Orders
router.get('/user/:userId', authenticate, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.params.userId })
      .populate('items.menuItem')
      .sort({ createdAt: -1 });

    res.json({ 
      count: orders.length,
      orders 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get Single Order
router.get('/:orderId', authenticate, async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    order.orderStatus = status;
    order.statusHistory.push({
      status,
      note: note || `Order status updated to ${status}`
    });

    if (status === 'delivered') {
      order.actualDeliveryTime = new Date();
    }

    await order.save();

    res.json({
      success: true,
      message: 'Order status updated successfully',
      order
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Cancel Order
router.post('/:orderId/cancel', authenticate, async (req, res) => {
  try {
    const { reason } = req.body;
    
    const order = await Order.findOne({ orderId: req.params.orderId });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (['delivered', 'cancelled'].includes(order.orderStatus)) {
      return res.status(400).json({ 
        error: 'Cannot cancel this order' 
      });
    }

    order.orderStatus = 'cancelled';
    order.cancelReason = reason;
    order.statusHistory.push({
      status: 'cancelled',
      note: reason || 'Order cancelled by user'
    });

    await order.save();

    res.json({
      success: true,
      message: 'Order cancelled successfully',
      order
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get All Orders (Admin)
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    
    let query = {};
    if (status) query.orderStatus = status;

    const orders = await Order.find(query)
      .populate('user', 'name email phone enrollmentNumber')
      .populate('items.menuItem')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const count = await Order.countDocuments(query);

    res.json({
      orders,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      totalOrders: count
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;orderId })
      .populate('user', 'name email phone')
      .populate('items.menuItem');

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ order });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update Order Status
router.put('/:orderId/status', authenticate, async (req, res) => {
  try {
    const { status, note } = req.body;
    
    const order = await Order.findOne({ orderId: req.params.