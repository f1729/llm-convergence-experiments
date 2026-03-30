'use strict';

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const CONFIG = Object.freeze({
  BCRYPT_ROUNDS: parseInt(process.env.BCRYPT_ROUNDS, 10) || 12,

  ACCESS_TOKEN_SECRET:
    process.env.JWT_ACCESS_SECRET ||
    (() => {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_ACCESS_SECRET env var is required in production');
      }
      return crypto.randomBytes(64).toString('hex');
    })(),

  REFRESH_TOKEN_SECRET:
    process.env.JWT_REFRESH_SECRET ||
    (() => {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_REFRESH_SECRET env var is required in production');
      }
      return crypto.randomBytes(64).toString('hex');
    })(),

  ACCESS_TOKEN_EXPIRES_IN: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m',
  REFRESH_TOKEN_EXPIRES_IN: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
  JWT_ALGORITHM: 'HS256',
});

class AuthError extends Error {
  constructor(message, code, statusCode = 401) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

class RateLimitError extends Error {
  constructor(retryAfterMs) {
    super('Too many requests. Please try again later.');
    this.name = 'RateLimitError';
    this.code = 'RATE_LIMITED';
    this.statusCode = 429;
    this.retryAfterMs = retryAfterMs;
  }
}

async function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new AuthError('Password must be a non-empty string', 'INVALID_PASSWORD', 400);
  }
  const normalised = _normalisePasswordInput(password);
  return bcrypt.hash(normalised, CONFIG.BCRYPT_ROUNDS);
}

async function verifyPassword(password, hash) {
  if (typeof password !== 'string' || typeof hash !== 'string') {
    return false;
  }
  const normalised = _normalisePasswordInput(password);
  return bcrypt.compare(normalised, hash);
}

// bcrypt silently truncates input at 72 bytes. SHA-256 + base64 collapses any
// password to exactly 44 bytes, making all lengths safe and equally treated.
function _normalisePasswordInput(password) {
  return crypto.createHash('sha256').update(password, 'utf8').digest('base64');
}

const _refreshTokenStore = new Map();

function _purgeExpiredRefreshTokens() {
  const now = Date.now();
  for (const [jti, meta] of _refreshTokenStore) {
    if (meta.expiresAt <= now) {
      _refreshTokenStore.delete(jti);
    }
  }
}

function issueTokens(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new AuthError('Payload must be an object', 'INVALID_PAYLOAD', 400);
  }

  const jti = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);

  const accessToken = jwt.sign(
    { ...payload, type: 'access' },
    CONFIG.ACCESS_TOKEN_SECRET,
    {
      algorithm: CONFIG.JWT_ALGORITHM,
      expiresIn: CONFIG.ACCESS_TOKEN_EXPIRES_IN,
      jwtid: crypto.randomUUID(),
      issuedAt: now,
    }
  );

  const refreshToken = jwt.sign(
    { sub: payload.userId, type: 'refresh', jti },
    CONFIG.REFRESH_TOKEN_SECRET,
    {
      algorithm: CONFIG.JWT_ALGORITHM,
      expiresIn: CONFIG.REFRESH_TOKEN_EXPIRES_IN,
      jwtid: jti,
    }
  );

  const decoded = jwt.decode(refreshToken);
  _refreshTokenStore.set(jti, {
    userId: payload.userId,
    expiresAt: decoded.exp * 1000,
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: CONFIG.ACCESS_TOKEN_EXPIRES_IN,
  };
}

function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, CONFIG.ACCESS_TOKEN_SECRET, {
      algorithms: [CONFIG.JWT_ALGORITHM],
    });
    if (payload.type !== 'access') {
      throw new AuthError('Token type mismatch', 'TOKEN_TYPE_MISMATCH');
    }
    return payload;
  } catch (err) {
    if (err instanceof AuthError) throw err;
    if (err.name === 'TokenExpiredError') {
      throw new AuthError('Access token has expired', 'TOKEN_EXPIRED');
    }
    throw new AuthError('Invalid access token', 'TOKEN_INVALID');
  }
}

function refreshTokens(refreshToken) {
  let decoded;
  try {
    decoded = jwt.verify(refreshToken, CONFIG.REFRESH_TOKEN_SECRET, {
      algorithms: [CONFIG.JWT_ALGORITHM],
    });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AuthError('Refresh token has expired', 'REFRESH_TOKEN_EXPIRED');
    }
    throw new AuthError('Invalid refresh token', 'REFRESH_TOKEN_INVALID');
  }

  if (decoded.type !== 'refresh') {
    throw new AuthError('Token type mismatch', 'TOKEN_TYPE_MISMATCH');
  }

  _purgeExpiredRefreshTokens();

  const stored = _refreshTokenStore.get(decoded.jti);
  if (!stored) {
    throw new AuthError('Refresh token not recognised (possible reuse)', 'REFRESH_TOKEN_REUSE');
  }

  _refreshTokenStore.delete(decoded.jti);

  return issueTokens({ userId: decoded.sub });
}

function revokeRefreshToken(refreshToken) {
  const decoded = jwt.decode(refreshToken);
  if (decoded && decoded.jti) {
    _refreshTokenStore.delete(decoded.jti);
  }
}

const _rateLimitStore = new Map();
const RATE_LIMIT_PURGE_INTERVAL_MS = 300_000;

function checkRateLimit(key, windowMs, max) {
  const now = Date.now();
  const entry = _rateLimitStore.get(key);

  if (!entry || now - entry.windowStart >= windowMs) {
    _rateLimitStore.set(key, { count: 1, windowStart: now });
    return;
  }

  entry.count += 1;

  if (entry.count > max) {
    const retryAfterMs = windowMs - (now - entry.windowStart);
    throw new RateLimitError(retryAfterMs);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of _rateLimitStore) {
    if (now - entry.windowStart >= RATE_LIMIT_PURGE_INTERVAL_MS) {
      _rateLimitStore.delete(key);
    }
  }
}, RATE_LIMIT_PURGE_INTERVAL_MS).unref();

function requireAuth(options = {}) {
  return function authMiddleware(req, res, next) {
    try {
      const authHeader = req.headers['authorization'] || '';
      if (!authHeader.startsWith('Bearer ')) {
        throw new AuthError('Missing or malformed Authorization header', 'NO_TOKEN');
      }

      const token = authHeader.slice(7).trim();
      req.user = verifyAccessToken(token);
      next();
    } catch (err) {
      if (options.onError) {
        return options.onError(err, req, res, next);
      }
      const status = err.statusCode || 401;
      res.status(status).json({
        error: err.code || 'UNAUTHORIZED',
        message: err.message,
      });
    }
  };
}

function rateLimit(options = {}) {
  const {
    windowMs = 60_000,
    max = 100,
    keyFn = (req) => req.ip || req.socket?.remoteAddress || 'unknown',
    onError,
  } = options;

  return function rateLimitMiddleware(req, res, next) {
    try {
      const key = keyFn(req);
      checkRateLimit(key, windowMs, max);

      const entry = _rateLimitStore.get(key);
      const remaining = Math.max(0, max - (entry ? entry.count : 0));
      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', remaining);
      res.setHeader(
        'X-RateLimit-Reset',
        Math.ceil(((entry ? entry.windowStart : Date.now()) + windowMs) / 1000)
      );

      next();
    } catch (err) {
      if (err instanceof RateLimitError) {
        res.setHeader('Retry-After', Math.ceil(err.retryAfterMs / 1000));
      }
      if (onError) {
        return onError(err, req, res, next);
      }
      const status = err.statusCode || 500;
      res.status(status).json({
        error: err.code || 'INTERNAL_ERROR',
        message: err.message,
      });
    }
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  issueTokens,
  verifyAccessToken,
  refreshTokens,
  revokeRefreshToken,
  checkRateLimit,
  requireAuth,
  rateLimit,
  AuthError,
  RateLimitError,
};
