const jwt = require('jsonwebtoken');
const { store } = require('../store');
const config = require('../config');

function signToken(user) {
  return jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: '30d' });
}

// Requires a valid "Authorization: Bearer <token>" header.
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'You must be logged in.' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await store.users.findById(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'Account not found. Please log in again.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

module.exports = { signToken, requireAuth };
