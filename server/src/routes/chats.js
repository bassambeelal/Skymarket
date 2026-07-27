const express = require('express');
const crypto = require('crypto');
const { store } = require('../store');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function isParticipant(conv, userId) {
  return conv.buyerId === userId || conv.sellerId === userId;
}

// Builds the chat-list payload for several conversations at once: one lookup
// for the other participants, one for the listings, one for unread counts.
async function enrichConversations(convs, me) {
  if (!convs.length) return [];

  const otherIds = convs.map((c) => (c.buyerId === me ? c.sellerId : c.buyerId));
  const [users, listings, unread] = await Promise.all([
    store.users.findManyByIds([...new Set(otherIds)]),
    store.listings.findManyByIds([...new Set(convs.map((c) => c.listingId))]),
    store.messages.unreadCounts(convs.map((c) => c.id), me),
  ]);

  const userById = new Map(users.map((u) => [u.id, u]));
  const listingById = new Map(listings.map((l) => [l.id, l]));

  return convs.map((c) => {
    const other = userById.get(c.buyerId === me ? c.sellerId : c.buyerId);
    const listing = listingById.get(c.listingId);
    return {
      id: c.id,
      listing: listing
        ? { id: listing.id, title: listing.title, image: listing.images[0] || null }
        : null,
      other: other ? { id: other.id, name: other.name } : { id: null, name: 'Unknown user' },
      lastMessage: c.lastMessageText
        ? { text: c.lastMessageText, senderId: c.lastMessageSenderId }
        : null,
      unread: unread[c.id] || 0,
      lastMessageAt: c.lastMessageAt,
    };
  });
}

// POST /api/chats { listingId } - start (or reopen) a chat about a listing.
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { listingId } = req.body || {};
    const listing = await store.listings.findById(listingId);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    if (listing.sellerId === req.user.id) {
      return res.status(400).json({ error: 'This is your own listing.' });
    }

    let conv = await store.chats.findByListingAndBuyer(listingId, req.user.id);
    if (!conv) {
      const now = new Date().toISOString();
      conv = {
        id: crypto.randomUUID(),
        listingId,
        buyerId: req.user.id,
        sellerId: listing.sellerId,
        lastMessageText: null,
        lastMessageSenderId: null,
        createdAt: now,
        lastMessageAt: now,
      };
      await store.chats.insert(conv);
    }
    const [enriched] = await enrichConversations([conv], req.user.id);
    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

// All my conversations, most recent first.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const convs = await store.chats.listForUser(req.user.id);
    res.json(await enrichConversations(convs, req.user.id));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const conv = await store.chats.findById(req.params.id);
    if (!conv || !isParticipant(conv, req.user.id)) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    const [enriched] = await enrichConversations([conv], req.user.id);
    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

// Messages in a conversation (also marks them as read).
router.get('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const conv = await store.chats.findById(req.params.id);
    if (!conv || !isParticipant(conv, req.user.id)) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const msgs = await store.messages.listForConversation(conv.id);
    await store.messages.markRead(conv.id, req.user.id);

    res.json(msgs.map(({ id, senderId, text, createdAt }) => ({ id, senderId, text, createdAt })));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const conv = await store.chats.findById(req.params.id);
    if (!conv || !isParticipant(conv, req.user.id)) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const text = (req.body?.text || '').trim();
    if (!text) return res.status(400).json({ error: 'Message cannot be empty.' });
    if (text.length > 1000) return res.status(400).json({ error: 'Message is too long (max 1000 characters).' });

    const message = {
      id: crypto.randomUUID(),
      conversationId: conv.id,
      senderId: req.user.id,
      text,
      createdAt: new Date().toISOString(),
      readBy: [req.user.id],
    };
    await store.messages.insert(message);

    const { id, senderId, createdAt } = message;
    res.status(201).json({ id, senderId, text, createdAt });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
