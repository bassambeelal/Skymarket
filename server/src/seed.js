// Refreshes the demo accounts and sample data. Safe to re-run: it replaces
// only demo-account data and never touches listings from real accounts.
// Run with: npm run seed  (restart the server afterwards so it reloads the db)
// Also runs automatically on boot when SEED_ON_BOOT=1 and the db is empty.
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { db, save } = require('./db');

function ensureUser(email, name, phone) {
  let user = db.users.find((u) => u.email === email);
  if (!user) {
    user = {
      id: crypto.randomUUID(),
      name,
      email,
      phone,
      passwordHash: bcrypt.hashSync('password123', 10),
      favorites: [],
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
  }
  return user;
}

const items = [
  {
    title: 'Engineering Mathematics by K.A. Stroud (7th Edition)',
    description:
      'Very clean copy, no torn pages. Used it for MTH 201 and 202. Pickup at the school gate or library. Price slightly negotiable.',
    price: 4500,
    category: 'Textbooks',
    condition: 'Good',
  },
  {
    title: 'GST Past Questions Compilation (100 & 200 Level)',
    description: 'Printed and spiral-bound compilation of GST past questions with answers. Very helpful for exam prep.',
    price: 1500,
    category: 'Textbooks',
    condition: 'Brand New',
  },
  {
    title: 'HP Laptop Charger (65W, blue tip)',
    description: 'Original HP charger, works perfectly. Fits most HP Pavilion and ProBook models.',
    price: 7000,
    category: 'Electronics',
    condition: 'Like New',
  },
  {
    title: 'Scientific Calculator - Casio fx-991EX ClassWiz',
    description: 'Approved for exams. Solar + battery. Comes with the slide cover.',
    price: 9500,
    category: 'Electronics',
    condition: 'Like New',
  },
  {
    title: 'Ankara Fabric - 6 Yards (Original Wax Print)',
    description:
      'Beautiful ankara wax print, 6 full yards. Perfect for gowns, senator wear or matching outfits. More designs available - message me.',
    price: 7500,
    category: 'Textiles & Fabrics',
    condition: 'Brand New',
  },
  {
    title: 'Atamfa da Shadda - Quality Fabrics (per yard)',
    description: 'Quality shadda and atamfa materials sold per yard. Different colours available. Price is per yard.',
    price: 1800,
    category: 'Textiles & Fabrics',
    condition: 'Brand New',
  },
  {
    title: 'Thrift Denim Jackets (Grade A)',
    description: 'Clean first-grade denim jackets, different sizes available. DM for pictures of available pieces.',
    price: 6000,
    category: 'Fashion & Clothing',
    condition: 'Good',
  },
  {
    title: 'Nike Air Force 1 (Size 43)',
    description: 'White AF1s, worn a few times, still very clean. Size 43 / US 9.5.',
    price: 28000,
    category: 'Fashion & Clothing',
    condition: 'Like New',
  },
  {
    title: 'Mini Fridge - Perfect for Your Room',
    description:
      'Small silver mini fridge for drinks and food. Very low power consumption. Buyer picks up close to campus.',
    price: 45000,
    category: 'Home & Living',
    condition: 'Good',
  },
  {
    title: 'Reading Table and Chair Set',
    description: 'Sturdy wooden reading table with matching chair. Great for your apartment.',
    price: 15000,
    category: 'Home & Living',
    condition: 'Fair',
  },
  {
    title: 'Home Tutoring - Mathematics & Physics',
    description:
      'One-on-one tutoring for 100 level Maths and Physics courses. Flexible schedule, weekends available. Price is per session.',
    price: 2000,
    category: 'Services',
    condition: 'Brand New',
  },
];

const foods = [
  {
    title: 'Party Jollof Rice & Grilled Chicken (per pack)',
    description:
      'Smoky party jollof with grilled chicken, salad and plantain. Order before 10am - pickup or delivery around campus from 1pm.',
    price: 2500,
    availableDays: ['Monday', 'Wednesday', 'Friday'],
  },
  {
    title: 'Small Chops Pack',
    description: 'Spring rolls, samosa, puff puff and grilled gizzard. Great for hangouts and birthdays.',
    price: 1500,
    availableDays: ['Friday', 'Saturday'],
  },
  {
    title: 'Zobo Drink (1 Litre, Chilled)',
    description: 'Fresh chilled zobo made with natural ingredients, no preservatives. Order a day ahead for big quantities.',
    price: 800,
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  },
  {
    title: 'Puff Puff (1 Dozen, Fried Fresh)',
    description: 'Soft and fluffy puff puff, fried fresh when you order. Weekend special!',
    price: 1000,
    availableDays: ['Saturday', 'Sunday'],
  },
];

function runSeed() {
  const demo = ensureUser('demo@sun.edu.ng', 'Demo Student', '08012345678');
  const vendor = ensureUser('vendor@sun.edu.ng', 'Amina Yusuf', '08023456789');

  // Wipe previous demo-account listings (and orders/chats hanging off them).
  const demoIds = new Set([demo.id, vendor.id]);
  db.listings = db.listings.filter((l) => !demoIds.has(l.sellerId));
  const keptListingIds = new Set(db.listings.map((l) => l.id));
  db.orders = db.orders.filter((o) => keptListingIds.has(o.listingId));
  const keptConvIds = new Set();
  db.conversations = db.conversations.filter((c) => {
    const keep = keptListingIds.has(c.listingId);
    if (keep) keptConvIds.add(c.id);
    return keep;
  });
  db.messages = db.messages.filter((m) => keptConvIds.has(m.conversationId));

  const now = Date.now();
  let i = 0;
  function pushListing(sellerId, type, data) {
    const listing = {
      id: crypto.randomUUID(),
      sellerId,
      type,
      condition: 'Brand New',
      availableDays: [],
      ...data,
      category: type === 'food' ? 'Food & Drinks' : data.category,
      phone: db.users.find((u) => u.id === sellerId).phone,
      images: [],
      status: 'available',
      createdAt: new Date(now - i++ * 5 * 60 * 60 * 1000).toISOString(),
    };
    db.listings.push(listing);
    return listing;
  }

  items.forEach((s) => pushListing(demo.id, 'item', s));
  const foodListings = foods.map((s) => pushListing(vendor.id, 'food', s));

  // A sample order + chat so the Orders and Chats pages aren't empty.
  const jollof = foodListings[0];
  db.orders.push({
    id: crypto.randomUUID(),
    listingId: jollof.id,
    title: jollof.title,
    unitPrice: jollof.price,
    buyerId: demo.id,
    sellerId: vendor.id,
    quantity: 2,
    day: 'Friday',
    deliveryDate: new Date(now + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    note: 'Please make one of them extra spicy 🌶️',
    status: 'pending',
    createdAt: new Date(now - 60 * 60 * 1000).toISOString(),
  });

  const conv = {
    id: crypto.randomUUID(),
    listingId: jollof.id,
    buyerId: demo.id,
    sellerId: vendor.id,
    createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    lastMessageAt: new Date(now - 50 * 60 * 1000).toISOString(),
  };
  db.conversations.push(conv);
  db.messages.push(
    {
      id: crypto.randomUUID(),
      conversationId: conv.id,
      senderId: demo.id,
      text: 'Hi! Do you deliver to the campus gate on Fridays?',
      createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
      readBy: [demo.id, vendor.id],
    },
    {
      id: crypto.randomUUID(),
      conversationId: conv.id,
      senderId: vendor.id,
      text: 'Yes! I deliver around campus between 1pm and 3pm. Just place your order before 10am 😊',
      createdAt: new Date(now - 50 * 60 * 1000).toISOString(),
      readBy: [vendor.id],
    }
  );

  save();
  console.log('Seeded demo data:');
  console.log(`  Student account: demo@sun.edu.ng / password123 (${items.length} listings)`);
  console.log(`  Food vendor:     vendor@sun.edu.ng / password123 (${foods.length} food listings)`);
  console.log('  Plus 1 sample order and 1 sample chat between them.');
}

if (require.main === module) {
  runSeed();
}

module.exports = { runSeed };
