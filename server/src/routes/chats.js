const express = require('express');
const crypto = require('crypto');
const { db, save } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function isParticipant(conv, userId) {
  return conv.buyerId === userId || conv.sellerId === userId;
}

function enrichConversation(conv, me) {
  const listing = db.listings.find((l) => l.id === conv.listingId);
  const otherId = conv.buyerId === me ? conv.sellerId : conv.buyerId;
  const other = db.users.find((u) => u.id === otherId);
  const msgs = db.messages.filter((m) => m.conversationId === conv.id);
  const last = msgs[msgs.length - 1];
  return {
    id: conv.id,
    listing: listing
      ? { id: listing.id, title: listing.title, image: listing.images[0] || null }
      : null,
    other: other ? { id: other.id, name: other.name } : { id: null, name: 'Unknown user' },
    lastMessage: last ? { text: last.text, senderId: last.senderId } : null,
    unread: msgs.filter((m) => m.senderId !== me && !m.readBy.includes(me)).length,
    lastMessageAt: conv.lastMessageAt,
  };
}

// POST /api/chats { listingId } - start (or reopen) a chat about a listing.
router.post('/', requireAuth, (req, res) => {
  const { listingId } = req.body || {};
  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  if (listing.sellerId === req.user.id) {
    return res.status(400).json({ error: 'This is your own listing.' });
  }

  let conv = db.conversations.find(
    (c) => c.listingId === listingId && c.buyerId === req.user.id
  );
  if (!conv) {
    conv = {
      id: crypto.randomUUID(),
      listingId,
      buyerId: req.user.id,
      sellerId: listing.sellerId,
      createdAt: new Date().toISOString(),
      lastMessageAt: new Date().toISOString(),
    };
    db.conversations.push(conv);
    save();
  }
  res.json(enrichConversation(conv, req.user.id));
});

// All my conversations, most recent first.
router.get('/', requireAuth, (req, res) => {
  const mine = db.conversations
    .filter((c) => isParticipant(c, req.user.id))
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  res.json(mine.map((c) => enrichConversation(c, req.user.id)));
});

router.get('/:id', requireAuth, (req, res) => {
  const conv = db.conversations.find((c) => c.id === req.params.id);
  if (!conv || !isParticipant(conv, req.user.id)) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  res.json(enrichConversation(conv, req.user.id));
});

// Messages in a conversation (also marks them as read).
router.get('/:id/messages', requireAuth, (req, res) => {
  const conv = db.conversations.find((c) => c.id === req.params.id);
  if (!conv || !isParticipant(conv, req.user.id)) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }

  const msgs = db.messages
    .filter((m) => m.conversationId === conv.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  let changed = false;
  for (const m of msgs) {
    if (m.senderId !== req.user.id && !m.readBy.includes(req.user.id)) {
      m.readBy.push(req.user.id);
      changed = true;
    }
  }
  if (changed) save();

  res.json(msgs.map(({ id, senderId, text, createdAt }) => ({ id, senderId, text, createdAt })));
});

router.post('/:id/messages', requireAuth, (req, res) => {
  const conv = db.conversations.find((c) => c.id === req.params.id);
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
  db.messages.push(message);
  conv.lastMessageAt = message.createdAt;
  save();

  const { id, senderId, createdAt } = message;
  res.status(201).json({ id, senderId, text, createdAt });
});

module.exports = router;
