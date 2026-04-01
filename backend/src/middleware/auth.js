const jwt = require('jsonwebtoken');
const { config } = require('../config');

function getBearer(req) {
  const h = req.headers.authorization;
  if (!h) return '';
  const [type, token] = h.split(' ');
  if (type !== 'Bearer' || !token) return '';
  return token;
}

function requireUser(req, res, next) {
  const token = getBearer(req);
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const decoded = jwt.verify(token, config.jwtSecret, { issuer: config.jwtIssuer });
    if (decoded.role !== 'user') return res.status(403).json({ error: 'Forbidden' });
    req.auth = { role: 'user', phone: decoded.phone };
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

function requireAdmin(req, res, next) {
  const token = getBearer(req);
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const decoded = jwt.verify(token, config.jwtSecret, { issuer: config.jwtIssuer });
    if (decoded.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    req.auth = { role: 'admin' };
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = { requireUser, requireAdmin };

