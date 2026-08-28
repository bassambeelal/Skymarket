const express = require('express');
const crypto = require('crypto');
const { store, attachSellers } = require('../store');
const { requireAuth } = require('../middleware/auth');
const { uploadImages, storeUploadedImages, deleteImages } = require('../uploads');
const config = require('../config');

const router = express.Router();

const CATEGORIES = [
  'Textbooks',
  'Electronics',
  'Fashion & Clothing',
  'Textiles & Fabrics',
  'Food & Drinks',
  'Home & Living',
  'Services',
  'Other',
];
const CONDITIONS = ['Brand New', 'Like New', 'Good', 'Fair'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function parseDays(raw) {
  let days = raw;
  if (typeof raw === 'string') {
    try {
      days = JSON.parse(raw);
    } catch {
      days = [];
    }
  }
  if (!Array.isArray(days)) return [];
  // Keep canonical order and drop invalid/duplicate entries.
  return DAYS.filter((d) => days.includes(d));
}

function validateFields({ title, price, category, condition }) {
  if (!title || !title.trim()) return 'Please enter a title.';
  if (title.trim().length > 120) return 'Title is too long (max 120 characters).';
  const priceNum = Number(price);
  if (!Number.isFinite(priceNum) || priceNum < 0) return 'Please enter a valid price.';
  if (priceNum > 100000000) return 'That price is too high.';
  if (!CATEGORIES.includes(category)) return 'Please choose a valid category.';
  if (!CONDITIONS.includes(condition)) return 'Please choose a valid condition.';
  return null;
}

// GET /api/listings?search=&category=&type=&cursor=&limit=
// Returns { items, nextCursor } - pass nextCursor back as `cursor` for the
// next page. Paginated so the feed stays fast with thousands of listings.
router.get('/', async (req, res, next) => {
  try {
    const { search, category, type, includeSold, cursor, sort, minPrice, maxPrice } = req.query;
    const limit = Math.min(Math.max(Number(req.query.limit) || config.pageSize, 1), 50);

    const page = await store.listings.search({
      search: search ? String(search).slice(0, 100) : '',
      category,
      type,
      includeSold: Boolean(includeSold),
      limit,
      before: cursor || null,
      sort,
      minPrice,
      maxPrice,
    });

    res.json({ items: await attachSellers(page.items), nextCursor: page.nextCursor });
  } catch (err) {
    next(err);
  }
});

router.get('/meta/options', (req, res) => {
  res.json({ categories: CATEGORIES, conditions: CONDITIONS, days: DAYS });
});

router.get('/:id', async (req, res, next) => {
  try {
    let listing = await store.listings.findById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });

    // Increment view count
    if (store.listings.incrementViews) {
      listing = (await store.listings.incrementViews(req.params.id)) || listing;
    }

    res.json(await attachSellers(listing));
  } catch (err) {
    next(err);
  }
});

// POST /api/listings - multipart form with up to 3 images.
// type "item" = normal listing; type "food" = pre-order with availableDays.
router.post('/', requireAuth, uploadImages, async (req, res, next) => {
  try {
    const { title, description, price, condition, phone, type } = req.body;
    const isFood = type === 'food';
    const category = isFood ? 'Food & Drinks' : req.body.category;

    const error = validateFields({ title, price, category, condition: condition || 'Brand New' });
    if (error) return res.status(400).json({ error });

    const availableDays = isFood ? parseDays(req.body.availableDays) : [];
    if (isFood && availableDays.length === 0) {
      return res.status(400).json({ error: 'Pick at least one day you are available to sell.' });
    }

    const { images, imageIds } = await storeUploadedImages(req.files);

    const listing = {
      id: crypto.randomUUID(),
      sellerId: req.user.id,
      type: isFood ? 'food' : 'item',
      title: title.trim(),
      description: (description || '').trim().slice(0, 2000),
      price: Number(price),
      category,
      condition: condition || 'Brand New',
      availableDays,
      // Contact number shown to buyers; defaults to the seller's account phone.
      phone: (phone || req.user.phone || '').replace(/[\s-]/g, ''),
      images,
      imageIds,
      status: 'available',
      createdAt: new Date().toISOString(),
    };
    await store.listings.insert(listing);

    res.status(201).json(await attachSellers(listing));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/listings/:id - owner only (edit fields or mark sold)
router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const listing = await store.listings.findById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    if (listing.sellerId !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own listings.' });
    }

    const { title, description, price, category, condition, phone, status, availableDays } = req.body || {};
    const changes = {};
    if (title !== undefined) changes.title = String(title).trim().slice(0, 120);
    if (description !== undefined) changes.description = String(description).trim().slice(0, 2000);
    if (price !== undefined && Number.isFinite(Number(price))) changes.price = Number(price);
    if (category !== undefined && CATEGORIES.includes(category) && listing.type !== 'food') {
      changes.category = category;
    }
    if (condition !== undefined && CONDITIONS.includes(condition)) changes.condition = condition;
    if (phone !== undefined) changes.phone = String(phone).replace(/[\s-]/g, '');
    if (status === 'available' || status === 'sold') changes.status = status;
    if (availableDays !== undefined && listing.type === 'food') {
      const days = parseDays(availableDays);
      if (days.length) changes.availableDays = days;
    }

    const updated = await store.listings.update(req.params.id, changes);
    res.json(await attachSellers(updated));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const listing = await store.listings.findById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    if (listing.sellerId !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own listings.' });
    }

    await store.listings.remove(req.params.id);
    await deleteImages(listing.imageIds);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
