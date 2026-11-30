import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

function signUserToken(user) {
  return jwt.sign(
    { id: user._id, email: user.email, name: user.name, role: user.role, badgeId: user.badgeId },
    process.env.JWT_SECRET || 'indusxr_super_secret_jwt_key_2026',
    { expiresIn: '12h' }
  );
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, badgeId } = req.body;
    if (!name || !email || !password || !badgeId) {
      return res.status(400).json({ message: 'Name, email, password, and badgeId are required' });
    }
    const existing = await User.findOne({ $or: [{ email: email.toLowerCase() }, { badgeId }] });
    if (existing) {
      return res.status(409).json({ message: 'User with this email or badge ID already exists' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: role === 'ADMIN' ? 'ADMIN' : 'TECHNICIAN',
      badgeId
    });
    const token = signUserToken(user);
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, badgeId: user.badgeId }
    });
  } catch (err) {
    res.status(500).json({ message: 'Registration failed', error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = signUserToken(user);
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, badgeId: user.badgeId }
    });
  } catch (err) {
    res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
