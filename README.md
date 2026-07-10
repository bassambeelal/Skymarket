# 🛍️ SkyMarket — Skyline University Nigeria Campus Marketplace

A full-stack web application where Skyline University students can buy and sell
on campus: textbooks, electronics, fabrics, fashion, food pre-orders, and services.

Built with **React (Vite)** on the frontend and **Node.js + Express** on the backend.

## Features

- 🔐 **Student accounts** — register and log in (JWT authentication, bcrypt-hashed passwords)
- 📋 **Browse & search** — filter by campus-relevant categories: textbooks, electronics,
  fashion & clothing, textiles & fabrics, food & drinks, home & living, services
- 📸 **Post listings** — title, description, price (₦), condition, and up to 3 photos
- 🍛 **Food & drinks pre-orders** — vendors set the days they're available; buyers can
  only order for those days. Sellers accept, decline, or complete orders from the Orders page
- 💬 **In-app chat** — message any seller directly, with unread badges in the navbar
- ❤️ **Saved listings** — tap the heart on any listing to keep it on your Saved page
- 📲 **WhatsApp & calls** — one-tap WhatsApp chat (with pre-filled message) or phone call
- ✅ **Manage your listings** — mark items as sold, pause food orders, relist, or delete
- 📱 **Mobile-friendly** — responsive design that works well on phones

## Project structure

```
├── client/          # React frontend (Vite)
│   └── src/
│       ├── pages/       # Browse, ListingDetail, PostItem, MyListings,
│       │                # Orders, Chats, Saved, Auth
│       ├── components/  # ListingCard
│       ├── api.js       # fetch wrapper + helpers (₦ formatting, WhatsApp links)
│       ├── constants.js # categories, weekdays, date helpers
│       └── AuthContext.jsx  # session + favorites state
└── server/          # Express API
    └── src/
        ├── routes/      # auth, listings (CRUD + uploads), orders, chats, favorites
        ├── middleware/  # JWT auth middleware
        ├── db.js        # JSON-file database (swap for MongoDB/Postgres later)
        └── seed.js      # demo data
```

## Getting started

You need [Node.js](https://nodejs.org) 20 or newer.

**1. Install dependencies** (first time only):

```
npm install --prefix server
npm install --prefix client
```

**2. (Optional) Seed demo data** — adds demo accounts and sample listings
(safe to re-run; it refreshes demo data without touching real accounts):

```
npm run seed --prefix server
```

Demo logins (password for both: `password123`):
- `demo@sun.edu.ng` — student with regular listings
- `vendor@sun.edu.ng` — food vendor taking pre-orders

If the server is already running, restart it after seeding so it reloads the database.

**3. Start both servers** (in two separate terminals):

```
npm run dev --prefix server     # API on http://localhost:4000
npm run dev --prefix client     # App on http://localhost:5173
```

Then open **http://localhost:5173** in your browser.

## Configuration (optional)

Set these environment variables before starting the server:

| Variable | Purpose | Example |
|---|---|---|
| `JWT_SECRET` | Secret for signing login tokens — **set your own in production** | any long random string |
| `ALLOWED_EMAIL_DOMAIN` | Restrict signups to school emails | `sun.edu.ng` |
| `PORT` | API port (default 4000) | `4000` |
| `SEED_ON_BOOT` | Auto-seed demo data on boot when the db is empty (`1` = on) | `1` |

## Deploying online (Render, free)

The repo includes a [render.yaml](render.yaml) blueprint that runs the whole app
(API + built React client) as **one free web service**:

1. Push this repository to GitHub.
2. Sign up at [render.com](https://render.com) (free, sign in with GitHub).
3. In the dashboard click **New + → Blueprint**, pick this repository, and
   click **Apply**. Render reads `render.yaml` and does the rest.
4. After the first build (~2–3 min) your app is live at
   `https://skymarket-XXXX.onrender.com` — share that link with anyone.

**Free-tier things to know:**

- The service **sleeps after ~15 min without visitors**; the next visit takes
  up to a minute to wake up. That's normal.
- The disk is **wiped on every deploy/restart** — accounts, listings, photos,
  and chats reset. `SEED_ON_BOOT=1` refills the demo data so the site is never
  empty. For real day-to-day use, the next step is moving `server/src/db.js`
  to a hosted database (e.g. free MongoDB Atlas or Neon Postgres) and photos
  to a service like Cloudinary.

To build and run the production version locally:

```
npm run build   # installs deps + builds the client into client/dist
npm start       # serves app + API together on http://localhost:4000
```

## Where the data lives

- Listings and accounts: `server/data/db.json`
- Uploaded photos: `server/uploads/`

Both are created automatically and ignored by git. The database is a simple JSON
file so the app runs anywhere with zero setup — `server/src/db.js` is the only
file to change if you later move to MongoDB or PostgreSQL.

## Ideas for future improvements

- Ratings/reviews for sellers and food vendors
- Admin dashboard for moderating listings
- Push/email notifications for new orders and messages
- Persistent database (MongoDB Atlas / Neon Postgres) + photo hosting (Cloudinary)
  so deployed data survives restarts
