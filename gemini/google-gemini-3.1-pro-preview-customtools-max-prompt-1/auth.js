const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

const SALT_ROUNDS = 10;

/**
 * Hashes a plain text password using bcrypt.
 * @param {string} password - The plain text password to hash.
 * @returns {Promise<string>} - The hashed password.
 */
async function hashPassword(password) {
  if (!password) throw new Error('Password is required');
  return await bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compares a plain text password with a bcrypt hash.
 * @param {string} password - The plain text password.
 * @param {string} hash - The bcrypt hash to compare against.
 * @returns {Promise<boolean>} - True if they match, false otherwise.
 */
async function comparePassword(password, hash) {
  if (!password || !hash) return false;
  return await bcrypt.compare(password, hash);
}

/**
 * Generates a JSON Web Token (JWT).
 * @param {object} payload - The data to embed in the token.
 * @param {string} secret - The secret key used to sign the token.
 * @param {string|number} expiresIn - Token expiration (e.g., '1h', '7d', or seconds).
 * @returns {string} - The signed JWT.
 */
function generateToken(payload, secret, expiresIn = '1h') {
  if (!payload || !secret) throw new Error('Payload and secret are required to generate a token');
  return jwt.sign(payload, secret, { expiresIn });
}

/**
 * Express middleware to verify a JWT token from the Authorization header.
 * Expects the header format: "Authorization: Bearer <token>"
 * @param {string} secret - The secret key used to verify the token.
 * @returns {function} - Express middleware function.
 */
function verifyTokenMiddleware(secret) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: Missing or invalid Authorization header' });
    }

    const token = authHeader.split(' ')[1];

    try {
      const decoded = jwt.verify(token, secret);
      // Attach the decoded payload to the request object for downstream use
      req.user = decoded;
      next();
    } catch (err) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
    }
  };
}

/**
 * Creates an Express rate limiter middleware.
 * @param {number} windowMs - Timeframe for which requests are checked/remembered (in milliseconds).
 * @param {number} maxRequests - Max number of connections during windowMs milliseconds before sending a 429 response.
 * @param {string} message - Error message returned when the limit is exceeded.
 * @returns {function} - Express rate limit middleware.
 */
function createRateLimiter(windowMs = 15 * 60 * 1000, maxRequests = 100, message = 'Too many requests, please try again later.') {
  return rateLimit({
    windowMs,
    max: maxRequests,
    message: { error: message },
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  });
}

module.exports = {
  hashPassword,
  comparePassword,
  generateToken,
  verifyTokenMiddleware,
  createRateLimiter
};
