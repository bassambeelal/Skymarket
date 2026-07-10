// Simple JSON-file database. Swap this module for MongoDB/Postgres later
// without touching the routes - they only use the helpers exported here.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function load() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return {};
  }
}

const db = load();

// Upgrade older database files in place: new collections and fields.
db.users ||= [];
db.listings ||= [];
db.orders ||= [];
db.conversations ||= [];
db.messages ||= [];
for (const u of db.users) u.favorites ||= [];

const RENAMED_CATEGORIES = { 'Hostel & Home': 'Home & Living', Fashion: 'Fashion & Clothing' };
for (const l of db.listings) {
  if (RENAMED_CATEGORIES[l.category]) l.category = RENAMED_CATEGORIES[l.category];
  l.type ||= 'item';
  l.availableDays ||= [];
}

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

function withSeller(listing) {
  const seller = db.users.find((u) => u.id === listing.sellerId);
  return { ...listing, seller: seller ? { id: seller.id, name: seller.name } : null };
}

module.exports = { db, save, publicUser, withSeller };
