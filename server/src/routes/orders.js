const express = require('express');
const crypto = require('crypto');
const { db, save } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Next calendar date (YYYY-MM-DD) for a weekday name; today counts.
function nextDateFor(day) {
  const target = DAYS.indexOf(day);
  const d = new Date();
  const today = (d.getDay() + 6) % 7; // convert Sunday=0 to Monday=0
  d.setDate(d.getDate() + ((target - today + 7) % 7));
  return d.toISOString().slice(0, 10);
}

function enrich(order) {
  const buyer = db.users.find((u) => u.id === order.buyerId);
  const seller = db.users.find((u) => u.id === order.sellerId);
  return {
    ...order,
    buyerName: buyer ? buyer.name : 'Unknown',
    buyerPhone: buyer ? buyer.phone : '',
    sellerName: seller ? seller.name : 'Unknown',
    sellerPhone: seller ? seller.phone : '',
  };
}

const byNewest = (a, b) => b.createdAt.localeCompare(a.createdAt);

// POST /api/orders { listingId, quantity, day, note }
router.post('/', requireAuth, (req, res) => {
  const { listingId, quantity, day, note } = req.body || {};

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  if (listing.type !== 'food') {
    return res.status(400).json({ error: 'This listing does not take orders — contact the seller instead.' });
  }
  if (listing.status !== 'available') {
    return res.status(400).json({ error: 'This seller is not taking orders right now.' });
  }
  if (listing.sellerId === req.user.id) {
    return res.status(400).json({ error: 'You cannot order from yourself.' });
  }

  const qty = Math.floor(Number(quantity));
  if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
    return res.status(400).json({ error: 'Quantity must be between 1 and 50.' });
  }
  if (!listing.availableDays.includes(day)) {
    return res.status(400).json({ error: 'The seller is not available on that day.' });
  }

  const order = {
    id: crypto.randomUUID(),
    listingId: listing.id,
    title: listing.title,
    unitPrice: listing.price,
    buyerId: req.user.id,
    sellerId: listing.sellerId,
    quantity: qty,
    day,
    deliveryDate: nextDateFor(day),
    note: (note || '').trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  db.orders.push(order);
  save();

  res.status(201).json(enrich(order));
});

// Orders I placed (as a buyer).
router.get('/mine', requireAuth, (req, res) => {
  res.json(db.orders.filter((o) => o.buyerId === req.user.id).sort(byNewest).map(enrich));
});

// Orders for my listings (as a seller).
router.get('/received', requireAuth, (req, res) => {
  res.json(db.orders.filter((o) => o.sellerId === req.user.id).sort(byNewest).map(enrich));
});

// PATCH /api/orders/:id { status }
// Seller: pending -> accepted/declined, accepted -> completed. Buyer: pending -> cancelled.
router.patch('/:id', requireAuth, (req, res) => {
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const isSeller = order.sellerId === req.user.id;
  const isBuyer = order.buyerId === req.user.id;
  if (!isSeller && !isBuyer) return res.status(403).json({ error: 'This is not your order.' });

  const { status } = req.body || {};
  const allowed = isSeller
    ? { pending: ['accepted', 'declined'], accepted: ['completed'] }
    : { pending: ['cancelled'] };

  if (!(allowed[order.status] || []).includes(status)) {
    return res.status(400).json({ error: `This order can no longer be changed (it is ${order.status}).` });
  }

  order.status = status;
  save();
  res.json(enrich(order));
});

module.exports = router;
