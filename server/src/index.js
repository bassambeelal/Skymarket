const express = require('express');
const cors = require('cors');
const compression = require('compression');
const path = require('path');
const fs = require('fs');
const config = require('./config');
const { store, backend } = require('./store');
const { requireAuth } = require('./middleware/auth');
const { UPLOADS_DIR } = require('./uploads');

const app = express();

// Allow any origin: the web app is same-origin in production, and a future
// mobile app sends no Origin header at all.
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '1mb' }));

// Local image files (production images are served by Cloudinary's CDN).
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d', fallthrough: true }));

// All API routes live under one router mounted at both /api and /api/v1.
// The versioned path is what a mobile app should use: released apps keep
// working against /api/v1 even if the web app later moves to /api/v2.
const api = express.Router();

api.use('/auth', require('./routes/auth'));
api.use('/listings', require('./routes/listings'));
api.use('/orders', require('./routes/orders'));
api.use('/chats', require('./routes/chats'));
api.use('/favorites', require('./routes/favorites'));

// Listings owned by the logged-in user (including sold ones).
api.get('/my/listings', requireAuth, async (req, res, next) => {
  try {
    const page = await store.listings.search({
      sellerId: req.user.id,
      includeSold: true,
      limit: 200,
    });
    res.json(page.items);
  } catch (err) {
    next(err);
  }
});

// Counts for the navbar badges: unread chat messages + pending orders to fulfil.
api.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const convs = await store.chats.listForUser(req.user.id);
    const [unreadMessages, pendingOrders] = await Promise.all([
      store.messages.totalUnread(convs.map((c) => c.id), req.user.id),
      store.orders.countPendingForSeller(req.user.id),
    ]);
    res.json({ unreadMessages, pendingOrders });
  } catch (err) {
    next(err);
  }
});

api.get('/health', (req, res) => {
  res.json({ ok: true, name: 'SkyMarket API', storage: backend, images: config.useCloudinary ? 'cloudinary' : 'local' });
});

app.use('/api', api);
app.use('/api/v1', api);

// In production, serve the built React app (client/dist) from this server too,
// so the whole site runs as a single service.
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  // Hashed asset filenames never change contents, so cache them hard.
  app.use('/assets', express.static(path.join(CLIENT_DIST, 'assets'), { maxAge: '1y', immutable: true }));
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
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'That image is too large (max 8MB each).'
        : 'Image upload failed: ' + err.message;
    return res.status(400).json({ error: message });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

async function start() {
  // Catch a bad MONGODB_URI here, where we can explain it, rather than letting
  // the driver fail with something cryptic.
  if (config.mongoUriError) {
    config.banner(['CONFIGURATION ERROR', '', '  ' + config.mongoUriError]);
    process.exit(1);
  }

  await store.init();

  // Hosts with an ephemeral disk start empty after every deploy - optionally
  // refill with demo data so the site is never blank.
  if (config.seedOnBoot && (await store.isEmpty())) {
    await require('./seed').runSeed();
  }

  const server = app.listen(config.port, () => {
    console.log(`SkyMarket API running on http://localhost:${config.port}`);
    console.log(`  storage: ${backend}   images: ${config.useCloudinary ? 'cloudinary' : 'local disk'}`);
  });

  // Finish in-flight requests and close the database cleanly on shutdown.
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => {
      server.close(async () => {
        await store.close();
        process.exit(0);
      });
    });
  }
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
