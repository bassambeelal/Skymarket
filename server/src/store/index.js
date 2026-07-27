// Picks the storage backend: MongoDB when MONGODB_URI is set, otherwise a
// local JSON file so the app still runs with zero setup during development.
const config = require('../config');

const store = config.useMongo ? require('./mongo') : require('./json');

// Attaches { seller: { id, name } } to listings using one lookup for the
// whole batch rather than one per listing.
async function attachSellers(items) {
  const list = Array.isArray(items) ? items : [items];
  const ids = [...new Set(list.map((l) => l.sellerId))];
  const sellers = await store.users.findManyByIds(ids);
  const byId = new Map(sellers.map((u) => [u.id, u]));

  const enriched = list.map((l) => {
    const seller = byId.get(l.sellerId);
    return { ...l, seller: seller ? { id: seller.id, name: seller.name } : null };
  });
  return Array.isArray(items) ? enriched : enriched[0];
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

module.exports = { store, attachSellers, publicUser, backend: config.useMongo ? 'mongodb' : 'json' };
