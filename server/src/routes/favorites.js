const express = require('express');
const { db, save, withSeller } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Full listing objects for the user's saved items.
router.get('/', requireAuth, (req, res) => {
  const items = req.user.favorites
    .map((id) => db.listings.find((l) => l.id === id))
    .filter(Boolean);
  res.json(items.map(withSeller));
});

// Just the ids - used to light up the hearts in the UI.
router.get('/ids', requireAuth, (req, res) => {
  res.json(req.user.favorites);
});

router.post('/:listingId/toggle', requireAuth, (req, res) => {
  const { listingId } = req.params;
  if (!db.listings.some((l) => l.id === listingId)) {
    return res.status(404).json({ error: 'Listing not found.' });
  }

  const favorites = req.user.favorites;
  const index = favorites.indexOf(listingId);
  const favorited = index === -1;
  if (favorited) favorites.push(listingId);
  else favorites.splice(index, 1);
  save();

  res.json({ favorited });
});

module.exports = router;
