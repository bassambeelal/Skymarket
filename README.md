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
        ├── store/       # storage adapters: mongo.js + json.js, same interface
        ├── uploads.js   # image handling: Cloudinary or local disk
        ├── config.js    # all environment variables in one place
        └── seed.js      # demo data
```

## Getting started

You need [Node.js](https://nodejs.org) 20 or newer.

**1. Install dependencies** (first time only):

```
npm install --prefix server
npm install --prefix client
```

**2. (Optional) Seed demo data** — adds demo accounts and sample listings.
It refuses to run if the database already has accounts, so it can't wipe real
data by accident (add `-- --force` if you really want to reset):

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

## Configuration

Every variable is optional — with none of them set, the app runs entirely
locally with no accounts or keys needed.

| Variable | Purpose | Example |
|---|---|---|
| `MONGODB_URI` | MongoDB connection string. **Unset = JSON file** (`server/data/db.json`) | `mongodb+srv://…` |
| `CLOUDINARY_URL` | Cloudinary credentials. **Unset = photos on local disk** | `cloudinary://key:secret@cloud` |
| `JWT_SECRET` | Secret for signing login tokens — **set your own in production** | any long random string |
| `ALLOWED_EMAIL_DOMAIN` | Restrict signups to school emails | `sun.edu.ng` |
| `PORT` | Port to listen on (default 4000) | `4000` |
| `SEED_ON_BOOT` | Add demo data on boot, only if the database is empty | `1` |
| `PAGE_SIZE` | Listings per page of the feed (default 24) | `24` |

## Deploying for real use

The app is built to run as **one service** (API + React app together) backed by
two free managed services that do the heavy lifting:

- **MongoDB Atlas** — real database, so nothing is lost when the app restarts
- **Cloudinary** — stores photos and delivers them from a CDN, automatically
  resized and compressed per request. This is what keeps the app fast when
  there are thousands of pictures

### 1. Create the free accounts

**MongoDB Atlas** ([mongodb.com/atlas](https://www.mongodb.com/atlas)) — create a
free **M0** cluster. Under *Database Access* add a user; under *Network Access*
allow access from anywhere (`0.0.0.0/0`) so Render can reach it. Then hit
**Connect → Drivers** and copy the connection string — that's `MONGODB_URI`.

**Cloudinary** ([cloudinary.com](https://cloudinary.com)) — sign up and copy the
**API environment variable** from the dashboard — that's `CLOUDINARY_URL`.

### 2. Deploy

1. Push this repository to GitHub.
2. At [render.com](https://render.com), sign in with GitHub.
3. **New + → Blueprint**, pick this repository, **Apply**. Render reads
   [render.yaml](render.yaml) and configures everything.
4. When it asks for `MONGODB_URI` and `CLOUDINARY_URL`, paste the two values.
5. After the first build (~3 min) the app is live at
   `https://skymarket-XXXX.onrender.com`.

Open `/api/health` on the deployed site to confirm both are wired up — it should
report `"storage":"mongodb"` and `"images":"cloudinary"`.

### Handling real traffic

What's already in place for scale:

- **Cursor pagination** — the feed loads 24 listings at a time, so a thousand
  listings costs the same as ten
- **Database indexes** — created automatically on startup, so browsing,
  searching and filtering stay fast as data grows
- **CDN images with per-request resizing** — the browse grid downloads ~400px
  thumbnails, not 4MB phone photos
- **gzip compression** on API responses, and permanent caching of the app's
  hashed asset files

The remaining limit is Render's **free** instance, which sleeps after ~15
minutes idle (first visitor then waits up to a minute). Upgrading that one
service to the Starter plan (~$7/month) removes the sleeping and comfortably
serves thousands of daily visits. Nothing else needs to change.

To build and run the production version locally:

```
npm run build   # installs deps + builds the client into client/dist
npm start       # serves app + API together on http://localhost:4000
```

## Where the data lives

**In production:** MongoDB Atlas (accounts, listings, orders, chats) and
Cloudinary (photos).

**Locally, with no configuration:** `server/data/db.json` and `server/uploads/`.
Both are created automatically and ignored by git.

`server/src/store/` holds the two interchangeable storage adapters —
`mongo.js` and `json.js` implement the same interface, and
`server/src/store/index.js` picks one based on whether `MONGODB_URI` is set.
Routes never know which is in use.

## Building a mobile app later

The API is ready to be used by a native app:

- Every route is also served under **`/api/v1/…`** — build the mobile app
  against that path and released versions keep working even if the web app
  later moves to `/api/v2`
- **Token authentication** (`Authorization: Bearer …`) works the same from a
  phone as from the browser; there are no cookies or sessions
- **Cursor pagination** (`?cursor=…`) suits infinite-scrolling mobile lists
- **Image URLs are absolute** Cloudinary links, and the app can request any
  size it needs by inserting a transformation — see `imageUrl()` in
  `client/src/api.js` for the pattern to copy

## Ideas for future improvements

- Ratings/reviews for sellers and food vendors
- Admin dashboard for moderating listings
- Push/email notifications for new orders and messages
- WebSocket chat instead of polling (only needed at a few hundred simultaneous
  active chatters)
- Native mobile app against `/api/v1`
