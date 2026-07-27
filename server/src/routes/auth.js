const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { store, publicUser } = require('../store');
const { signToken } = require('../middleware/auth');
const config = require('../config');

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body || {};

    if (!name || !name.trim()) return res.status(400).json({ error: 'Please enter your name.' });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (config.allowedEmailDomain && !email.toLowerCase().endsWith('@' + config.allowedEmailDomain)) {
      return res.status(400).json({ error: `Please use your @${config.allowedEmailDomain} school email.` });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (!phone || !/^\+?\d{10,14}$/.test(phone.replace(/[\s-]/g, ''))) {
      return res.status(400).json({ error: 'Please enter a valid phone number (e.g. 08012345678).' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await store.users.findByEmail(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.replace(/[\s-]/g, ''),
      passwordHash: await bcrypt.hash(password, 10),
      favorites: [],
      createdAt: new Date().toISOString(),
    };
    await store.users.insert(user);

    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const user = await store.users.findByEmail((email || '').trim().toLowerCase());
    if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
