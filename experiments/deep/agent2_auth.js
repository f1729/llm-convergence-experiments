'use strict';

const express = require('express');
const bcrypt  = require('bcrypt');
const jwt     = require('jsonwebtoken');

const PORT          = parseInt(process.env.PORT ?? '3000', 10);
const JWT_SECRET    = process.env.JWT_SECRET;
const JWT_EXPIRES   = process.env.JWT_EXPIRES ?? '1h';
const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS ?? '12', 10);

if (!JWT_SECRET) {
  console.error('[FATAL] JWT_SECRET environment variable must be set.');
  process.exit(1);
}

const users = new Map();

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES,
    algorithm: 'HS256',
  });
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one lowercase letter.' };
  }
  if (!/\d/.test(password)) {
    return { valid: false, message: 'Password must contain at least one digit.' };
  }
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one special character.' };
  }
  return { valid: true };
}

function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header.' });
  }

  const BEARER_PREFIX = 'Bearer ';
  const token = authHeader.slice(BEARER_PREFIX.length);

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    req.user = decoded;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token has expired.' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token.' });
    }
    return res.status(401).json({ error: 'Token verification failed.' });
  }
}

async function register(req, res) {
  const { email, password } = req.body ?? {};

  if (typeof email !== 'string' || !isValidEmail(email)) {
    return res.status(400).json({ error: 'A valid email address is required.' });
  }

  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) {
    return res.status(400).json({ error: pwCheck.message });
  }

  const normalizedEmail = email.toLowerCase().trim();

  if (users.has(normalizedEmail)) {
    // Generic message intentionally avoids confirming whether the email is registered.
    return res.status(409).json({ error: 'Registration failed. Please try again.' });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const user = {
    id:           generateId(),
    email:        normalizedEmail,
    passwordHash,
    createdAt:    new Date(),
  };
  users.set(normalizedEmail, user);

  const token = signToken({ id: user.id, email: user.email });

  return res.status(201).json({
    message: 'Registration successful.',
    token,
    user: { id: user.id, email: user.email },
  });
}

async function login(req, res) {
  const { email, password } = req.body ?? {};

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const user = users.get(normalizedEmail);

  // Always run bcrypt.compare regardless of whether the user exists — prevents
  // timing-based user enumeration where an attacker measures response latency
  // to determine if an email account is registered.
  const DUMMY_HASH = '$2b$12$invalidhashplaceholderXXXXXXXXXXXXXXXXXXXXXXXXXX';
  const hashToCompare = user ? user.passwordHash : DUMMY_HASH;
  const match = await bcrypt.compare(password, hashToCompare);

  if (!user || !match) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken({ id: user.id, email: user.email });

  return res.status(200).json({
    message: 'Login successful.',
    token,
    user: { id: user.id, email: user.email },
  });
}

function getProfile(req, res) {
  const user = users.get(req.user.email);

  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  return res.status(200).json({
    user: {
      id:        user.id,
      email:     user.email,
      createdAt: user.createdAt,
    },
  });
}

const app = express();

app.use(express.json({ limit: '10kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.post('/auth/register', register);
app.post('/auth/login',    login);

app.get('/api/profile', authenticate, getProfile);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[ERROR]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Auth server listening on http://localhost:${PORT}`);
    console.log(`  POST /auth/register  – create a new account`);
    console.log(`  POST /auth/login     – obtain a JWT`);
    console.log(`  GET  /api/profile    – protected: requires Bearer token`);
  });
}

module.exports = { app, authenticate };
