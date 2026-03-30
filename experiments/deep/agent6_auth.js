const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const CONFIG = {
  JWT_SECRET: process.env.JWT_SECRET || 'CHANGE_ME_IN_PRODUCTION',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'CHANGE_ME_REFRESH_SECRET',
  ACCESS_TOKEN_EXPIRY: process.env.ACCESS_TOKEN_EXPIRY || '15m',
  REFRESH_TOKEN_EXPIRY: process.env.REFRESH_TOKEN_EXPIRY || '7d',
  BCRYPT_SALT_ROUNDS: parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 12,
};

const users = new Map();
let nextUserId = 1;

function generateAccessToken(payload) {
  return jwt.sign(payload, CONFIG.JWT_SECRET, {
    expiresIn: CONFIG.ACCESS_TOKEN_EXPIRY,
  });
}

function generateRefreshToken(payload) {
  return jwt.sign(payload, CONFIG.JWT_REFRESH_SECRET, {
    expiresIn: CONFIG.REFRESH_TOKEN_EXPIRY,
  });
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isStrongPassword(password) {
  // Requires >= 8 chars, one uppercase, one lowercase, one digit
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password)
  );
}

/**
 * @param {object}  opts
 * @param {number}  opts.windowMs  - Sliding window duration in ms (default 15 min)
 * @param {number}  opts.max       - Max requests per window per IP (default 100)
 * @param {string}  [opts.message] - Custom 429 response message
 * @returns {Function} Express middleware
 */
function rateLimiter(opts = {}) {
  const windowMs = opts.windowMs || 15 * 60 * 1000;
  const max = opts.max || 100;
  const message = opts.message || 'Too many requests. Please try again later.';

  const hits = new Map();

  const pruneInterval = setInterval(() => {
    const now = Date.now();
    for (const [ip, record] of hits) {
      record.timestamps = record.timestamps.filter((t) => now - t < windowMs);
      if (record.timestamps.length === 0) {
        hits.delete(ip);
      }
    }
  }, windowMs);
  // Prevent this interval from keeping the Node process alive
  if (pruneInterval.unref) pruneInterval.unref();

  return function rateLimitMiddleware(req, res, next) {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const now = Date.now();

    if (!hits.has(ip)) {
      hits.set(ip, { timestamps: [] });
    }

    const record = hits.get(ip);
    record.timestamps = record.timestamps.filter((t) => now - t < windowMs);
    record.timestamps.push(now);

    res.set('X-RateLimit-Limit', String(max));
    res.set('X-RateLimit-Remaining', String(Math.max(0, max - record.timestamps.length)));

    if (record.timestamps.length > max) {
      return res.status(429).json({ error: message });
    }

    next();
  };
}

async function register(req, res) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({ error: 'Invalid email format.' });
    }

    if (!isStrongPassword(password)) {
      return res.status(400).json({
        error:
          'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a digit.',
      });
    }

    if (users.has(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, CONFIG.BCRYPT_SALT_ROUNDS);
    const id = nextUserId++;
    const user = {
      id,
      email: normalizedEmail,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    users.set(normalizedEmail, user);

    const accessToken = generateAccessToken({ sub: id, email: normalizedEmail });
    const refreshTokenValue = generateRefreshToken({ sub: id, email: normalizedEmail });

    return res.status(201).json({
      message: 'Registration successful.',
      user: { id, email: normalizedEmail },
      accessToken,
      refreshToken: refreshTokenValue,
    });
  } catch (err) {
    console.error('Registration error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = users.get(normalizedEmail);

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const accessToken = generateAccessToken({ sub: user.id, email: normalizedEmail });
    const refreshTokenValue = generateRefreshToken({ sub: user.id, email: normalizedEmail });

    return res.status(200).json({
      message: 'Login successful.',
      user: { id: user.id, email: normalizedEmail },
      accessToken,
      refreshToken: refreshTokenValue,
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

function refreshToken(req, res) {
  try {
    const { refreshToken: token } = req.body || {};

    if (!token) {
      return res.status(400).json({ error: 'Refresh token is required.' });
    }

    let payload;
    try {
      payload = jwt.verify(token, CONFIG.JWT_REFRESH_SECRET);
    } catch (verifyErr) {
      return res.status(401).json({ error: 'Invalid or expired refresh token.' });
    }

    const newAccessToken = generateAccessToken({ sub: payload.sub, email: payload.email });

    return res.status(200).json({ accessToken: newAccessToken });
  } catch (err) {
    console.error('Refresh token error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header.' });
  }

  const token = authHeader.slice(7);

  try {
    const decoded = jwt.verify(token, CONFIG.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token has expired.' });
    }
    return res.status(401).json({ error: 'Invalid token.' });
  }
}

module.exports = {
  register,
  login,
  refreshToken,
  requireAuth,
  rateLimiter,
  CONFIG,
  _users: users,
};
