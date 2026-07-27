// Fills the database with demo accounts and sample listings.
// Run with: npm run seed        (wipes and re-creates the demo data)
// Also runs automatically on boot when SEED_ON_BOOT=1 and the database is empty.
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { store } = require('./store');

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

function makeUser(name, email, phone) {
  return {
    id: crypto.randomUUID(),
    name,
    email,
    phone,
    passwordHash: bcrypt.hashSync('password123', 10),
    favorites: [],
    createdAt: new Date().toISOString(),
  };
}

// Wipes the database and re-creates the demo data. Refuses to run on a
// database that already has accounts unless { force: true } is passed, so a
// stray `npm run seed` can never delete real students' listings.
async function runSeed({ force = false } = {}) {
  if (!force && !(await store.isEmpty())) {
    console.log('Database already has accounts - not seeding.');
    console.log('To wipe it and recreate the demo data, run: npm run seed -- --force');
    return false;
  }

  await store.reset();

  const demo = makeUser('Demo Student', 'demo@sun.edu.ng', '08012345678');
  const vendor = makeUser('Amina Yusuf', 'vendor@sun.edu.ng', '08023456789');
  await store.users.insert(demo);
  await store.users.insert(vendor);

  const now = Date.now();
  let i = 0;
  async function addListing(seller, type, data) {
    const listing = {
      id: crypto.randomUUID(),
      sellerId: seller.id,
      type,
      condition: 'Brand New',
      availableDays: [],
      ...data,
      category: type === 'food' ? 'Food & Drinks' : data.category,
      phone: seller.phone,
      images: [],
      imageIds: [],
      status: 'available',
      // Stagger creation times so the feed looks natural.
      createdAt: new Date(now - i++ * 5 * 60 * 60 * 1000).toISOString(),
    };
    await store.listings.insert(listing);
    return listing;
  }

  for (const item of items) await addListing(demo, 'item', item);
  const foodListings = [];
  for (const food of foods) foodListings.push(await addListing(vendor, 'food', food));

  // A sample order + chat so the Orders and Chats pages aren't empty.
  const jollof = foodListings[0];
  await store.orders.insert({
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
    lastMessageText: null,
    lastMessageSenderId: null,
    createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    lastMessageAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
  };
  await store.chats.insert(conv);

  await store.messages.insert({
    id: crypto.randomUUID(),
    conversationId: conv.id,
    senderId: demo.id,
    text: 'Hi! Do you deliver to the campus gate on Fridays?',
    createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    readBy: [demo.id, vendor.id],
  });
  await store.messages.insert({
    id: crypto.randomUUID(),
    conversationId: conv.id,
    senderId: vendor.id,
    text: 'Yes! I deliver around campus between 1pm and 3pm. Just place your order before 10am 😊',
    createdAt: new Date(now - 50 * 60 * 1000).toISOString(),
    readBy: [vendor.id],
  });

  console.log('Seeded demo data:');
  console.log(`  Student account: demo@sun.edu.ng / password123 (${items.length} listings)`);
  console.log(`  Food vendor:     vendor@sun.edu.ng / password123 (${foods.length} food listings)`);
  console.log('  Plus 1 sample order and 1 sample chat between them.');
  return true;
}

// Allow running this file directly: npm run seed [-- --force]
if (require.main === module) {
  const force = process.argv.includes('--force');
  store
    .init()
    .then(() => runSeed({ force }))
    .then(() => store.close())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seeding failed:', err);
      process.exit(1);
    });
}

module.exports = { runSeed };
