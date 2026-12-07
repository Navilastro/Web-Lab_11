import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

function unauthorized(res) {
  return res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Authentication required' });
}

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return unauthorized(res);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return unauthorized(res);
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
  } catch (_err) {
    return unauthorized(res);
  }

  if (!payload || typeof payload !== 'object' || typeof payload.sub !== 'string') {
    return unauthorized(res);
  }

  if (!mongoose.Types.ObjectId.isValid(payload.sub)) {
    return unauthorized(res);
  }

  let user;
  try {
    user = await User.findById(payload.sub);
  } catch (err) {
    return next(err);
  }

  if (!user) {
    return unauthorized(res);
  }

  req.user = user;
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return unauthorized(res);
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
    }
    return next();
  };
}
