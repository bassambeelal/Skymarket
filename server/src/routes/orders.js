const express = require('express');
const crypto = require('crypto');
const { store } = require('../store');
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

// Adds the names/phone numbers both sides need, in one lookup for the batch.
async function enrich(orders) {
  const list = Array.isArray(orders) ? orders : [orders];
  const ids = [...new Set(list.flatMap((o) => [o.buyerId, o.sellerId]))];
  const users = await store.users.findManyByIds(ids);
  const byId = new Map(users.map((u) => [u.id, u]));

  const enriched = list.map((o) => {
    const buyer = byId.get(o.buyerId);
    const seller = byId.get(o.sellerId);
    return {
      ...o,
      buyerName: buyer ? buyer.name : 'Unknown',
      buyerPhone: buyer ? buyer.phone : '',
      sellerName: seller ? seller.name : 'Unknown',
      sellerPhone: seller ? seller.phone : '',
    };
  });
  return Array.isArray(orders) ? enriched : enriched[0];
}

// POST /api/orders { listingId, quantity, day, note }
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { listingId, quantity, day, note } = req.body || {};

    const listing = await store.listings.findById(listingId);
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
      note: (note || '').trim().slice(0, 300),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    await store.orders.insert(order);

    res.status(201).json(await enrich(order));
  } catch (err) {
    next(err);
  }
});

// Orders I placed (as a buyer).
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const orders = await store.orders.findByBuyer(req.user.id);
    res.json(orders.length ? await enrich(orders) : []);
  } catch (err) {
    next(err);
  }
});

// Orders for my listings (as a seller).
router.get('/received', requireAuth, async (req, res, next) => {
  try {
    const orders = await store.orders.findBySeller(req.user.id);
    res.json(orders.length ? await enrich(orders) : []);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/orders/:id { status }
// Seller: pending -> accepted/declined, accepted -> completed. Buyer: pending -> cancelled.
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const order = await store.orders.findById(req.params.id);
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

    const updated = await store.orders.update(order.id, { status });
    res.json(await enrich(updated));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
