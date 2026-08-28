// MongoDB storage adapter - used in production when MONGODB_URI is set.
// Implements exactly the same async API as store/json.js.
const { MongoClient } = require('mongodb');
const config = require('../config');

let client;
let users, listings, orders, conversations, messages;

// Never return Mongo's internal _id to the app or the API.
const NO_ID = { projection: { _id: 0 } };

// User input goes into a regex, so escape anything with special meaning.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  async init() {
    client = new MongoClient(config.mongoUri, {
      maxPoolSize: 20,
      // Fail fast with a real error instead of hanging until the host gives up.
      serverSelectionTimeoutMS: 10000,
    });

    try {
      await client.connect();
    } catch (err) {
      // These two mistakes cause almost every failed first deployment.
      console.error('\nCould not connect to MongoDB:', err.message);
      console.error('  - "bad auth" means the username or password in MONGODB_URI is wrong.');
      console.error('    Check you replaced <db_username> and <db_password> with real values.');
      console.error('  - A timeout usually means Atlas is blocking this server.');
      console.error('    In Atlas: Network Access -> add 0.0.0.0/0 and wait for it to go Active.\n');
      throw err;
    }

    // Atlas hands out connection strings with no database name, in which case
    // the driver would silently use "test". Fall back to a named database so
    // the data always lands somewhere obvious.
    const nameInUri = config.mongoUri.split('/').pop().split('?')[0];
    const db = client.db(nameInUri || 'skymarket');

    users = db.collection('users');
    listings = db.collection('listings');
    orders = db.collection('orders');
    conversations = db.collection('conversations');
    messages = db.collection('messages');

    // Indexes are what keep queries fast as the data grows - without these,
    // every browse/search would scan the whole collection.
    await Promise.all([
      users.createIndex({ id: 1 }, { unique: true }),
      users.createIndex({ email: 1 }, { unique: true }),

      listings.createIndex({ id: 1 }, { unique: true }),
      listings.createIndex({ status: 1, createdAt: -1 }),
      listings.createIndex({ category: 1, status: 1, createdAt: -1 }),
      listings.createIndex({ sellerId: 1, createdAt: -1 }),

      orders.createIndex({ id: 1 }, { unique: true }),
      orders.createIndex({ buyerId: 1, createdAt: -1 }),
      orders.createIndex({ sellerId: 1, status: 1, createdAt: -1 }),

      conversations.createIndex({ id: 1 }, { unique: true }),
      conversations.createIndex({ listingId: 1, buyerId: 1 }),
      conversations.createIndex({ buyerId: 1, lastMessageAt: -1 }),
      conversations.createIndex({ sellerId: 1, lastMessageAt: -1 }),

      messages.createIndex({ id: 1 }, { unique: true }),
      messages.createIndex({ conversationId: 1, createdAt: 1 }),
      messages.createIndex({ conversationId: 1, senderId: 1, readBy: 1 }),
    ]);

    console.log('Connected to MongoDB');
  },

  async close() {
    if (client) await client.close();
  },

  async isEmpty() {
    return (await users.countDocuments({}, { limit: 1 })) === 0;
  },

  async reset() {
    await Promise.all([
      users.deleteMany({}),
      listings.deleteMany({}),
      orders.deleteMany({}),
      conversations.deleteMany({}),
      messages.deleteMany({}),
    ]);
  },

  users: {
    async findById(id) {
      return users.findOne({ id }, NO_ID);
    },
    async findByEmail(email) {
      return users.findOne({ email }, NO_ID);
    },
    async findManyByIds(ids) {
      return users.find({ id: { $in: ids } }, NO_ID).toArray();
    },
    async insert(user) {
      await users.insertOne({ ...user });
      return user;
    },
    async favoriteIds(userId) {
      const user = await users.findOne({ id: userId }, { projection: { _id: 0, favorites: 1 } });
      return user?.favorites || [];
    },
    async toggleFavorite(userId, listingId) {
      // One round trip: try to remove, and if nothing was removed, add it.
      const removed = await users.updateOne({ id: userId }, { $pull: { favorites: listingId } });
      if (removed.modifiedCount > 0) return false;
      await users.updateOne({ id: userId }, { $addToSet: { favorites: listingId } });
      return true;
    },
  },

  listings: {
    async search({ search, category, type, includeSold, sellerId, limit, before, sort, minPrice, maxPrice }) {
      const filter = {};
      if (sellerId) filter.sellerId = sellerId;
      if (!includeSold) filter.status = 'available';
      if (category && category !== 'All') filter.category = category;
      if (type) filter.type = type;
      if (minPrice !== undefined && minPrice !== null && minPrice !== '') {
        const min = Number(minPrice);
        if (Number.isFinite(min)) filter.price = { ...filter.price, $gte: min };
      }
      if (maxPrice !== undefined && maxPrice !== null && maxPrice !== '') {
        const max = Number(maxPrice);
        if (Number.isFinite(max)) filter.price = { ...filter.price, $lte: max };
      }
      if (search) {
        const rx = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ title: rx }, { description: rx }];
      }
      if (before) filter.createdAt = { $lt: before };

      let sortObj = { createdAt: -1 };
      if (sort === 'price_asc') {
        sortObj = { price: 1, createdAt: -1 };
      } else if (sort === 'price_desc') {
        sortObj = { price: -1, createdAt: -1 };
      }

      // Fetch one extra row to find out whether another page exists.
      const page = await listings
        .find(filter, NO_ID)
        .sort(sortObj)
        .limit(limit + 1)
        .toArray();

      const hasMore = page.length > limit;
      const items = page.slice(0, limit);
      return {
        items,
        nextCursor: hasMore ? items[items.length - 1].createdAt : null,
      };
    },
    async findById(id) {
      return listings.findOne({ id }, NO_ID);
    },
    async incrementViews(id) {
      return listings.findOneAndUpdate(
        { id },
        { $inc: { views: 1 } },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
    },
    async findManyByIds(ids) {
      return listings.find({ id: { $in: ids } }, NO_ID).toArray();
    },
    async insert(listing) {
      await listings.insertOne({ ...listing });
      return listing;
    },
    async update(id, changes) {
      return listings.findOneAndUpdate(
        { id },
        { $set: changes },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
    },
    async remove(id) {
      const removed = await listings.findOneAndDelete({ id }, { projection: { _id: 0 } });
      if (!removed) return null;
      // Drop anything that pointed at this listing.
      const convs = await conversations
        .find({ listingId: id }, { projection: { _id: 0, id: 1 } })
        .toArray();
      if (convs.length) {
        const convIds = convs.map((c) => c.id);
        await messages.deleteMany({ conversationId: { $in: convIds } });
        await conversations.deleteMany({ listingId: id });
      }
      return removed;
    },
  },

  orders: {
    async insert(order) {
      await orders.insertOne({ ...order });
      return order;
    },
    async findById(id) {
      return orders.findOne({ id }, NO_ID);
    },
    async findByBuyer(buyerId) {
      return orders.find({ buyerId }, NO_ID).sort({ createdAt: -1 }).toArray();
    },
    async findBySeller(sellerId) {
      return orders.find({ sellerId }, NO_ID).sort({ createdAt: -1 }).toArray();
    },
    async update(id, changes) {
      return orders.findOneAndUpdate(
        { id },
        { $set: changes },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
    },
    async countPendingForSeller(sellerId) {
      return orders.countDocuments({ sellerId, status: 'pending' });
    },
  },

  chats: {
    async findByListingAndBuyer(listingId, buyerId) {
      return conversations.findOne({ listingId, buyerId }, NO_ID);
    },
    async findById(id) {
      return conversations.findOne({ id }, NO_ID);
    },
    async insert(conv) {
      await conversations.insertOne({ ...conv });
      return conv;
    },
    async listForUser(userId) {
      return conversations
        .find({ $or: [{ buyerId: userId }, { sellerId: userId }] }, NO_ID)
        .sort({ lastMessageAt: -1 })
        .toArray();
    },
  },

  messages: {
    async listForConversation(conversationId) {
      return messages.find({ conversationId }, NO_ID).sort({ createdAt: 1 }).toArray();
    },
    async insert(message) {
      await messages.insertOne({ ...message });
      // Denormalised onto the conversation so the chat list needs no lookups.
      await conversations.updateOne(
        { id: message.conversationId },
        {
          $set: {
            lastMessageAt: message.createdAt,
            lastMessageText: message.text,
            lastMessageSenderId: message.senderId,
          },
        }
      );
      return message;
    },
    async markRead(conversationId, userId) {
      await messages.updateMany(
        { conversationId, senderId: { $ne: userId }, readBy: { $ne: userId } },
        { $addToSet: { readBy: userId } }
      );
    },
    async unreadCounts(conversationIds, userId) {
      if (!conversationIds.length) return {};
      // One aggregation for the whole list instead of a query per conversation.
      const rows = await messages
        .aggregate([
          {
            $match: {
              conversationId: { $in: conversationIds },
              senderId: { $ne: userId },
              readBy: { $ne: userId },
            },
          },
          { $group: { _id: '$conversationId', count: { $sum: 1 } } },
        ])
        .toArray();
      return Object.fromEntries(rows.map((r) => [r._id, r.count]));
    },
    async totalUnread(conversationIds, userId) {
      if (!conversationIds.length) return 0;
      return messages.countDocuments({
        conversationId: { $in: conversationIds },
        senderId: { $ne: userId },
        readBy: { $ne: userId },
      });
    },
  },
};
