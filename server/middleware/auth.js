import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
  } catch (_err) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (!payload || typeof payload !== 'object' || typeof payload.sub !== 'string') {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (!mongoose.Types.ObjectId.isValid(payload.sub)) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let user;
  try {
    user = await User.findById(payload.sub);
  } catch (err) {
    return next(err);
  }

  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  req.user = user;
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
    }
    return next();
  };
}
