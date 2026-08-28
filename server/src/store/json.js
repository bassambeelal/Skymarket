// JSON-file storage adapter - used for local development when MONGODB_URI
// is not set. Implements exactly the same async API as store/mongo.js so the
// routes never know which one they are talking to.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const db = (() => {
  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    data = {};
  }
  data.users ||= [];
  data.listings ||= [];
  data.orders ||= [];
  data.conversations ||= [];
  data.messages ||= [];

  // Upgrade databases written by older versions of the app.
  const RENAMED = { 'Hostel & Home': 'Home & Living', Fashion: 'Fashion & Clothing' };
  for (const u of data.users) u.favorites ||= [];
  for (const l of data.listings) {
    if (RENAMED[l.category]) l.category = RENAMED[l.category];
    l.type ||= 'item';
    l.availableDays ||= [];
    l.imageIds ||= [];
    l.views ||= 0;
  }
  for (const c of data.conversations) {
    c.lastMessageText ??= null;
    c.lastMessageSenderId ??= null;
  }
  return data;
})();

let saveTimer = null;
function save() {
  // Debounce writes so a burst of changes rewrites the file once.
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  }, 50);
}

const clone = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);
const byNewest = (a, b) => b.createdAt.localeCompare(a.createdAt);

module.exports = {
  async init() {},
  async close() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    }
  },
  async isEmpty() {
    return db.users.length === 0;
  },
  async reset() {
    db.users = [];
    db.listings = [];
    db.orders = [];
    db.conversations = [];
    db.messages = [];
    save();
  },

  users: {
    async findById(id) {
      return clone(db.users.find((u) => u.id === id));
    },
    async findByEmail(email) {
      return clone(db.users.find((u) => u.email === email));
    },
    async findManyByIds(ids) {
      const wanted = new Set(ids);
      return db.users.filter((u) => wanted.has(u.id)).map(clone);
    },
    async insert(user) {
      db.users.push(user);
      save();
      return clone(user);
    },
    async favoriteIds(userId) {
      const user = db.users.find((u) => u.id === userId);
      return user ? [...user.favorites] : [];
    },
    async toggleFavorite(userId, listingId) {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return false;
      const index = user.favorites.indexOf(listingId);
      const favorited = index === -1;
      if (favorited) user.favorites.push(listingId);
      else user.favorites.splice(index, 1);
      save();
      return favorited;
    },
  },

  listings: {
    // Cursor-paginated feed. `before` is the createdAt of the last item seen.
    async search({ search, category, type, includeSold, sellerId, limit, before, sort, minPrice, maxPrice }) {
      let items = db.listings;
      if (sellerId) items = items.filter((l) => l.sellerId === sellerId);
      if (!includeSold) items = items.filter((l) => l.status === 'available');
      if (category && category !== 'All') items = items.filter((l) => l.category === category);
      if (type) items = items.filter((l) => l.type === type);
      if (minPrice !== undefined && minPrice !== null && minPrice !== '') {
        const min = Number(minPrice);
        if (Number.isFinite(min)) items = items.filter((l) => l.price >= min);
      }
      if (maxPrice !== undefined && maxPrice !== null && maxPrice !== '') {
        const max = Number(maxPrice);
        if (Number.isFinite(max)) items = items.filter((l) => l.price <= max);
      }
      if (search) {
        const q = search.toLowerCase();
        items = items.filter(
          (l) =>
            l.title.toLowerCase().includes(q) || (l.description || '').toLowerCase().includes(q)
        );
      }

      if (sort === 'price_asc') {
        items = [...items].sort((a, b) => a.price - b.price || b.createdAt.localeCompare(a.createdAt));
      } else if (sort === 'price_desc') {
        items = [...items].sort((a, b) => b.price - a.price || b.createdAt.localeCompare(a.createdAt));
      } else {
        items = [...items].sort(byNewest);
      }

      if (before) items = items.filter((l) => l.createdAt < before);
      const page = items.slice(0, limit + 1);
      const hasMore = page.length > limit;
      const result = page.slice(0, limit).map(clone);
      return {
        items: result,
        nextCursor: hasMore ? result[result.length - 1].createdAt : null,
      };
    },
    async findById(id) {
      return clone(db.listings.find((l) => l.id === id));
    },
    async incrementViews(id) {
      const listing = db.listings.find((l) => l.id === id);
      if (listing) {
        listing.views = (listing.views || 0) + 1;
        save();
        return clone(listing);
      }
      return null;
    },
    async findManyByIds(ids) {
      const wanted = new Set(ids);
      return db.listings.filter((l) => wanted.has(l.id)).map(clone);
    },
    async insert(listing) {
      db.listings.push(listing);
      save();
      return clone(listing);
    },
    async update(id, changes) {
      const listing = db.listings.find((l) => l.id === id);
      if (!listing) return null;
      Object.assign(listing, changes);
      save();
      return clone(listing);
    },
    async remove(id) {
      const index = db.listings.findIndex((l) => l.id === id);
      if (index === -1) return null;
      const [removed] = db.listings.splice(index, 1);
      // Drop anything that pointed at this listing.
      db.conversations = db.conversations.filter((c) => {
        if (c.listingId !== id) return true;
        db.messages = db.messages.filter((m) => m.conversationId !== c.id);
        return false;
      });
      save();
      return clone(removed);
    },
  },

  orders: {
    async insert(order) {
      db.orders.push(order);
      save();
      return clone(order);
    },
    async findById(id) {
      return clone(db.orders.find((o) => o.id === id));
    },
    async findByBuyer(buyerId) {
      return db.orders.filter((o) => o.buyerId === buyerId).sort(byNewest).map(clone);
    },
    async findBySeller(sellerId) {
      return db.orders.filter((o) => o.sellerId === sellerId).sort(byNewest).map(clone);
    },
    async update(id, changes) {
      const order = db.orders.find((o) => o.id === id);
      if (!order) return null;
      Object.assign(order, changes);
      save();
      return clone(order);
    },
    async countPendingForSeller(sellerId) {
      return db.orders.filter((o) => o.sellerId === sellerId && o.status === 'pending').length;
    },
  },

  chats: {
    async findByListingAndBuyer(listingId, buyerId) {
      return clone(db.conversations.find((c) => c.listingId === listingId && c.buyerId === buyerId));
    },
    async findById(id) {
      return clone(db.conversations.find((c) => c.id === id));
    },
    async insert(conv) {
      db.conversations.push(conv);
      save();
      return clone(conv);
    },
    async listForUser(userId) {
      return db.conversations
        .filter((c) => c.buyerId === userId || c.sellerId === userId)
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
        .map(clone);
    },
  },

  messages: {
    async listForConversation(conversationId) {
      return db.messages
        .filter((m) => m.conversationId === conversationId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(clone);
    },
    async insert(message) {
      db.messages.push(message);
      const conv = db.conversations.find((c) => c.id === message.conversationId);
      if (conv) {
        // Denormalised so the chat list needs no extra lookups.
        conv.lastMessageAt = message.createdAt;
        conv.lastMessageText = message.text;
        conv.lastMessageSenderId = message.senderId;
      }
      save();
      return clone(message);
    },
    async markRead(conversationId, userId) {
      let changed = false;
      for (const m of db.messages) {
        if (m.conversationId === conversationId && m.senderId !== userId && !m.readBy.includes(userId)) {
          m.readBy.push(userId);
          changed = true;
        }
      }
      if (changed) save();
    },
    // { conversationId: unreadCount } for the given conversations.
    async unreadCounts(conversationIds, userId) {
      const wanted = new Set(conversationIds);
      const counts = {};
      for (const m of db.messages) {
        if (wanted.has(m.conversationId) && m.senderId !== userId && !m.readBy.includes(userId)) {
          counts[m.conversationId] = (counts[m.conversationId] || 0) + 1;
        }
      }
      return counts;
    },
    async totalUnread(conversationIds, userId) {
      const wanted = new Set(conversationIds);
      return db.messages.filter(
        (m) => wanted.has(m.conversationId) && m.senderId !== userId && !m.readBy.includes(userId)
      ).length;
    },
  },
};
