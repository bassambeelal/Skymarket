const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { db, save, publicUser } = require('../db');
const { signToken } = require('../middleware/auth');

const router = express.Router();

// Set ALLOWED_EMAIL_DOMAIN=sun.edu.ng to restrict signups to school emails.
const ALLOWED_EMAIL_DOMAIN = process.env.ALLOWED_EMAIL_DOMAIN || '';

router.post('/register', async (req, res) => {
  const { name, email, password, phone } = req.body || {};

  if (!name || !name.trim()) return res.status(400).json({ error: 'Please enter your name.' });
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (ALLOWED_EMAIL_DOMAIN && !email.toLowerCase().endsWith('@' + ALLOWED_EMAIL_DOMAIN)) {
    return res.status(400).json({ error: `Please use your @${ALLOWED_EMAIL_DOMAIN} school email.` });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (!phone || !/^\+?\d{10,14}$/.test(phone.replace(/[\s-]/g, ''))) {
    return res.status(400).json({ error: 'Please enter a valid phone number (e.g. 08012345678).' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const user = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.replace(/[\s-]/g, ''),
    passwordHash: await bcrypt.hash(password, 10),
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  save();

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = db.users.find((u) => u.email === (email || '').trim().toLowerCase());
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

module.exports = router;
