const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { requireAuth } = require('./middleware/auth');
const { db } = require('./db');

// On hosts with ephemeral disks (e.g. Render free tier) the database starts
// empty after every deploy - optionally refill it with demo data.
if (process.env.SEED_ON_BOOT === '1' && db.users.length === 0) {
  require('./seed').runSeed();
}

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/listings', require('./routes/listings'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/chats', require('./routes/chats'));
app.use('/api/favorites', require('./routes/favorites'));

// Listings owned by the logged-in user (including sold ones).
app.get('/api/my/listings', requireAuth, (req, res) => {
  const mine = db.listings
    .filter((l) => l.sellerId === req.user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(mine);
});

// Counts for the navbar badges: unread chat messages + pending orders to fulfil.
app.get('/api/notifications', requireAuth, (req, res) => {
  const me = req.user.id;
  const myConvIds = new Set(
    db.conversations.filter((c) => c.buyerId === me || c.sellerId === me).map((c) => c.id)
  );
  const unreadMessages = db.messages.filter(
    (m) => myConvIds.has(m.conversationId) && m.senderId !== me && !m.readBy.includes(me)
  ).length;
  const pendingOrders = db.orders.filter((o) => o.sellerId === me && o.status === 'pending').length;
  res.json({ unreadMessages, pendingOrders });
});

app.get('/api/health', (req, res) => res.json({ ok: true, name: 'SkyMarket API' }));

// In production, serve the built React app (client/dist) from this server too,
// so the whole site runs as a single service.
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// Friendly JSON errors (e.g. multer file-size limit).
app.use((err, req, res, next) => {
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: 'Image upload failed: ' + err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(PORT, () => {
  console.log(`SkyMarket API running on http://localhost:${PORT}`);
});

