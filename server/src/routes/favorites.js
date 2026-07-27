const express = require('express');
const { store, attachSellers } = require('../store');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Full listing objects for the user's saved items, newest save first.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const ids = await store.users.favoriteIds(req.user.id);
    if (!ids.length) return res.json([]);

    const found = await store.listings.findManyByIds(ids);
    const byId = new Map(found.map((l) => [l.id, l]));
    const ordered = [...ids].reverse().map((id) => byId.get(id)).filter(Boolean);

    res.json(await attachSellers(ordered));
  } catch (err) {
    next(err);
  }
});

// Just the ids - used to light up the hearts in the UI.
router.get('/ids', requireAuth, async (req, res, next) => {
  try {
    res.json(await store.users.favoriteIds(req.user.id));
  } catch (err) {
    next(err);
  }
});

router.post('/:listingId/toggle', requireAuth, async (req, res, next) => {
  try {
    const { listingId } = req.params;
    if (!(await store.listings.findById(listingId))) {
      return res.status(404).json({ error: 'Listing not found.' });
    }
    const favorited = await store.users.toggleFavorite(req.user.id, listingId);
    res.json({ favorited });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
