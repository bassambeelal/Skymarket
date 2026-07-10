const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { db, save, withSeller } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, crypto.randomUUID() + ext);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) => {
    cb(null, /^image\//.test(file.mimetype));
  },
});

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
  const priceNum = Number(price);
  if (!Number.isFinite(priceNum) || priceNum < 0) return 'Please enter a valid price.';
  if (!CATEGORIES.includes(category)) return 'Please choose a valid category.';
  if (!CONDITIONS.includes(condition)) return 'Please choose a valid condition.';
  return null;
}

// GET /api/listings?search=&category=&includeSold=1
router.get('/', (req, res) => {
  const { search, category, includeSold } = req.query;
  let items = db.listings;

  if (!includeSold) items = items.filter((l) => l.status === 'available');
  if (category && category !== 'All') items = items.filter((l) => l.category === category);
  if (search) {
    const q = search.toLowerCase();
    items = items.filter(
      (l) => l.title.toLowerCase().includes(q) || (l.description || '').toLowerCase().includes(q)
    );
  }

  items = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(items.map(withSeller));
});

router.get('/meta/options', (req, res) => {
  res.json({ categories: CATEGORIES, conditions: CONDITIONS, days: DAYS });
});

router.get('/:id', (req, res) => {
  const listing = db.listings.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  res.json(withSeller(listing));
});

// POST /api/listings - multipart form with up to 3 images.
// type "item" = normal listing; type "food" = pre-order food with availableDays.
router.post('/', requireAuth, upload.array('images', 3), (req, res) => {
  const { title, description, price, condition, phone, type } = req.body;
  const isFood = type === 'food';
  const category = isFood ? 'Food & Drinks' : req.body.category;

  const error = validateFields({ title, price, category, condition: condition || 'Brand New' });
  if (error) return res.status(400).json({ error });

  const availableDays = isFood ? parseDays(req.body.availableDays) : [];
  if (isFood && availableDays.length === 0) {
    return res.status(400).json({ error: 'Pick at least one day you are available to sell.' });
  }

  const listing = {
    id: crypto.randomUUID(),
    sellerId: req.user.id,
    type: isFood ? 'food' : 'item',
    title: title.trim(),
    description: (description || '').trim(),
    price: Number(price),
    category,
    condition: condition || 'Brand New',
    availableDays,
    // Contact number shown to buyers; defaults to the seller's account phone.
    phone: (phone || req.user.phone || '').replace(/[\s-]/g, ''),
    images: (req.files || []).map((f) => '/uploads/' + f.filename),
    status: 'available',
    createdAt: new Date().toISOString(),
  };
  db.listings.push(listing);
  save();

  res.status(201).json(withSeller(listing));
});

// PATCH /api/listings/:id - owner only (edit fields or mark sold)
router.patch('/:id', requireAuth, (req, res) => {
  const listing = db.listings.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  if (listing.sellerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only edit your own listings.' });
  }

  const { title, description, price, category, condition, phone, status, availableDays } = req.body || {};
  if (title !== undefined) listing.title = String(title).trim();
  if (description !== undefined) listing.description = String(description).trim();
  if (price !== undefined && Number.isFinite(Number(price))) listing.price = Number(price);
  if (category !== undefined && CATEGORIES.includes(category) && listing.type !== 'food') {
    listing.category = category;
  }
  if (condition !== undefined && CONDITIONS.includes(condition)) listing.condition = condition;
  if (phone !== undefined) listing.phone = String(phone).replace(/[\s-]/g, '');
  if (status === 'available' || status === 'sold') listing.status = status;
  if (availableDays !== undefined && listing.type === 'food') {
    const days = parseDays(availableDays);
    if (days.length) listing.availableDays = days;
  }
  save();

  res.json(withSeller(listing));
});

router.delete('/:id', requireAuth, (req, res) => {
  const index = db.listings.findIndex((l) => l.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Listing not found.' });
  if (db.listings[index].sellerId !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own listings.' });
  }

  const [removed] = db.listings.splice(index, 1);
  save();

  // Clean up image files for the deleted listing.
  for (const img of removed.images || []) {
    const file = path.join(UPLOADS_DIR, path.basename(img));
    fs.unlink(file, () => {});
  }

  res.json({ ok: true });
});

module.exports = router;
