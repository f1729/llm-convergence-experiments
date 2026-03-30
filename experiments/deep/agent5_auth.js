const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRY = '24h';
const SALT_ROUNDS = 10;

const users = new Map();

const bruteForceAttempts = new Map();
const BRUTE_FORCE_MAX_ATTEMPTS = 5;
const BRUTE_FORCE_WINDOW_MS = 15 * 60 * 1000;
const BRUTE_FORCE_LOCKOUT_MS = 30 * 60 * 1000;

const checkBruteForce = (req, res, next) => {
  const clientIp = req.ip || req.connection.remoteAddress;
  const now = Date.now();

  if (!bruteForceAttempts.has(clientIp)) {
    bruteForceAttempts.set(clientIp, { attempts: 0, lastAttemptTime: now });
    return next();
  }

  const record = bruteForceAttempts.get(clientIp);

  if (now - record.lastAttemptTime > BRUTE_FORCE_WINDOW_MS) {
    bruteForceAttempts.set(clientIp, { attempts: 0, lastAttemptTime: now });
    return next();
  }

  if (record.attempts >= BRUTE_FORCE_MAX_ATTEMPTS) {
    const lockoutTimeRemaining = BRUTE_FORCE_LOCKOUT_MS - (now - record.lockoutStartTime || 0);

    if (lockoutTimeRemaining > 0) {
      return res.status(429).json({
        error: 'Too many login attempts. Please try again later.',
        retryAfter: Math.ceil(lockoutTimeRemaining / 1000)
      });
    } else {
      bruteForceAttempts.set(clientIp, { attempts: 0, lastAttemptTime: now });
      return next();
    }
  }

  next();
};

const recordFailedAttempt = (req) => {
  const clientIp = req.ip || req.connection.remoteAddress;
  const now = Date.now();

  if (!bruteForceAttempts.has(clientIp)) {
    bruteForceAttempts.set(clientIp, {
      attempts: 1,
      lastAttemptTime: now,
      lockoutStartTime: undefined
    });
  } else {
    const record = bruteForceAttempts.get(clientIp);
    record.attempts += 1;
    record.lastAttemptTime = now;

    if (record.attempts >= BRUTE_FORCE_MAX_ATTEMPTS) {
      record.lockoutStartTime = now;
    }
  }
};

const clearFailedAttempts = (req) => {
  const clientIp = req.ip || req.connection.remoteAddress;
  bruteForceAttempts.delete(clientIp);
};

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token has expired' });
    }
    return res.status(403).json({ error: 'Invalid token' });
  }
};

app.post('/register', checkBruteForce, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    if (users.has(email)) {
      return res.status(409).json({ error: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    users.set(email, {
      email,
      passwordHash: hashedPassword,
      createdAt: new Date()
    });

    res.status(201).json({
      message: 'User registered successfully',
      email
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/login', checkBruteForce, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      recordFailedAttempt(req);
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = users.get(email);
    if (!user) {
      recordFailedAttempt(req);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      recordFailedAttempt(req);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    clearFailedAttempts(req);

    const token = jwt.sign(
      {
        email: user.email,
        iat: Math.floor(Date.now() / 1000)
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRY }
    );

    res.json({
      message: 'Login successful',
      token,
      expiresIn: JWT_EXPIRY
    });
  } catch (error) {
    console.error('Login error:', error);
    recordFailedAttempt(req);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/logout', authenticateToken, (req, res) => {
  res.json({ message: 'Logged out successfully' });
});

app.get('/api/profile', authenticateToken, (req, res) => {
  const user = users.get(req.user.email);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json({
    email: user.email,
    createdAt: user.createdAt
  });
});

app.put('/api/profile', authenticateToken, async (req, res) => {
  try {
    const { newPassword } = req.body;
    const user = users.get(req.user.email);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters' });
      }

      const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);
      user.passwordHash = hashedPassword;
    }

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Profile update failed' });
  }
});

app.get('/api/secure-data', authenticateToken, (req, res) => {
  res.json({
    message: 'This is sensitive data',
    user: req.user.email,
    accessTime: new Date().toISOString()
  });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Authentication server running on http://localhost:${PORT}`);
});

module.exports = { app, server, users, bruteForceAttempts };
