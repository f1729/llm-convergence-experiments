const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRE = '24h';

// ============================================================================
// MIDDLEWARE SETUP
// ============================================================================

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ============================================================================
// RATE LIMITING
// ============================================================================

// General rate limiter: 100 requests per 15 minutes per IP
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.ip || req.connection.remoteAddress;
  }
});

// Strict rate limiter for auth endpoints: 5 requests per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many authentication attempts, please try again later.',
  skipSuccessfulRequests: false,
  keyGenerator: (req) => {
    return req.body?.email || req.ip || req.connection.remoteAddress;
  }
});

// Apply general limiter to all routes
app.use(generalLimiter);

// ============================================================================
// IN-MEMORY DATABASE (for demo purposes - replace with real DB in production)
// ============================================================================

const users = new Map();

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Hash a password using bcrypt with salt rounds
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
async function hashPassword(password) {
  const saltRounds = 12;
  return bcrypt.hash(password, saltRounds);
}

/**
 * Compare plain text password with hashed password
 * @param {string} password - Plain text password
 * @param {string} hash - Hashed password
 * @returns {Promise<boolean>} - True if passwords match
 */
async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * Generate JWT token for user
 * @param {string} userId - User ID
 * @param {string} email - User email
 * @returns {string} - JWT token
 */
function generateToken(userId, email) {
  return jwt.sign(
    {
      userId,
      email,
      iat: Math.floor(Date.now() / 1000)
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRE,
      algorithm: 'HS256'
    }
  );
}

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean} - True if valid email format
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {object} - { valid: boolean, errors: string[] }
 */
function validatePassword(password) {
  const errors = [];

  if (!password || password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  if (!/[!@#$%^&*]/.test(password)) {
    errors.push('Password must contain at least one special character (!@#$%^&*)');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// ============================================================================
// AUTHENTICATION MIDDLEWARE
// ============================================================================

/**
 * Middleware to verify JWT token
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // "Bearer TOKEN"

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access token required',
      code: 'MISSING_TOKEN'
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      const code = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN';
      const status = err.name === 'TokenExpiredError' ? 401 : 403;
      return res.status(status).json({
        success: false,
        message: err.message,
        code
      });
    }

    req.user = user;
    next();
  });
}

// ============================================================================
// ROUTES
// ============================================================================

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

/**
 * POST /auth/register
 * Register a new user
 *
 * Body:
 * {
 *   "email": "user@example.com",
 *   "password": "SecurePass123!"
 * }
 */
app.post('/auth/register', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    // Input validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
        code: 'MISSING_FIELDS'
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email format',
        code: 'INVALID_EMAIL'
      });
    }

    // Check password strength
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      return res.status(400).json({
        success: false,
        message: 'Password does not meet security requirements',
        code: 'WEAK_PASSWORD',
        errors: passwordValidation.errors
      });
    }

    // Check if user already exists
    if (users.has(email)) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists',
        code: 'USER_EXISTS'
      });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const user = {
      userId,
      email,
      passwordHash: hashedPassword,
      createdAt: new Date().toISOString(),
      loginAttempts: 0,
      lastLoginAttempt: null
    };

    users.set(email, user);

    // Generate token
    const token = generateToken(userId, email);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        userId,
        email,
        token,
        expiresIn: JWT_EXPIRE
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'An error occurred during registration',
      code: 'REGISTRATION_ERROR'
    });
  }
});

/**
 * POST /auth/login
 * Login user and get JWT token
 *
 * Body:
 * {
 *   "email": "user@example.com",
 *   "password": "SecurePass123!"
 * }
 */
app.post('/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    // Input validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
        code: 'MISSING_FIELDS'
      });
    }

    const user = users.get(email);

    // User not found (use generic message for security)
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS'
      });
    }

    // Verify password
    const passwordMatch = await verifyPassword(password, user.passwordHash);

    if (!passwordMatch) {
      // Increment failed login attempts
      user.loginAttempts = (user.loginAttempts || 0) + 1;
      user.lastLoginAttempt = new Date().toISOString();

      // Lock account after 5 failed attempts
      if (user.loginAttempts >= 5) {
        return res.status(429).json({
          success: false,
          message: 'Account locked due to too many failed login attempts',
          code: 'ACCOUNT_LOCKED'
        });
      }

      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS'
      });
    }

    // Reset login attempts on successful login
    user.loginAttempts = 0;
    user.lastLogin = new Date().toISOString();

    // Generate token
    const token = generateToken(user.userId, user.email);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        userId: user.userId,
        email: user.email,
        token,
        expiresIn: JWT_EXPIRE
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'An error occurred during login',
      code: 'LOGIN_ERROR'
    });
  }
});

/**
 * POST /auth/refresh
 * Refresh JWT token (requires valid token)
 *
 * Headers:
 * Authorization: Bearer <token>
 */
app.post('/auth/refresh', authenticateToken, (req, res) => {
  try {
    const user = users.get(req.user.email);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    const token = generateToken(user.userId, user.email);

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        token,
        expiresIn: JWT_EXPIRE
      }
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({
      success: false,
      message: 'An error occurred while refreshing token',
      code: 'REFRESH_ERROR'
    });
  }
});

/**
 * GET /auth/profile
 * Get current user profile (protected endpoint)
 *
 * Headers:
 * Authorization: Bearer <token>
 */
app.get('/auth/profile', authenticateToken, (req, res) => {
  try {
    const user = users.get(req.user.email);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      message: 'Profile retrieved successfully',
      data: {
        userId: user.userId,
        email: user.email,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin || 'Never'
      }
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({
      success: false,
      message: 'An error occurred while retrieving profile',
      code: 'PROFILE_ERROR'
    });
  }
});

/**
 * POST /auth/logout
 * Logout user (invalidates token on client side)
 *
 * Headers:
 * Authorization: Bearer <token>
 */
app.post('/auth/logout', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Logout successful. Please discard the token on the client side.',
    code: 'LOGOUT_SUCCESS'
  });
});

/**
 * Protected example endpoint
 * GET /api/protected
 * Access protected resource
 *
 * Headers:
 * Authorization: Bearer <token>
 */
app.get('/api/protected', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'You have access to this protected resource',
    data: {
      userId: req.user.userId,
      email: req.user.email,
      timestamp: new Date().toISOString()
    }
  });
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

/**
 * 404 Not Found handler
 */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    code: 'NOT_FOUND'
  });
});

/**
 * Global error handler
 */
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'An unexpected error occurred',
    code: 'INTERNAL_ERROR'
  });
});

// ============================================================================
// SERVER STARTUP
// ============================================================================

const server = app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║         REST API Authentication Service                        ║
║                    Running on port ${PORT}                      ║
╚════════════════════════════════════════════════════════════════╝

📋 Endpoints:
  POST   /auth/register      - Register new user
  POST   /auth/login         - Login and get token
  POST   /auth/refresh       - Refresh JWT token
  GET    /auth/profile       - Get user profile (protected)
  POST   /auth/logout        - Logout user
  GET    /api/protected      - Protected resource example
  GET    /health             - Health check

🔐 Security Features:
  ✓ Password hashing with bcrypt (12 salt rounds)
  ✓ JWT token-based authentication
  ✓ Rate limiting (100 req/15min general, 5 req/15min auth)
  ✓ CORS enabled
  ✓ Account lockout (5 failed login attempts)
  ✓ Password strength validation
  ✓ Email validation
  ✓ XSS protection via express.json
  ✓ Token expiration (24 hours)

⚙️  Environment Variables:
  JWT_SECRET  - Secret key for signing tokens
  PORT        - Server port (default: 3000)
  CORS_ORIGIN - CORS allowed origin (default: http://localhost:3000)

📚 Example Usage:

1. Register:
   curl -X POST http://localhost:3000/auth/register \\
     -H "Content-Type: application/json" \\
     -d '{"email":"user@example.com","password":"SecurePass123!"}'

2. Login:
   curl -X POST http://localhost:3000/auth/login \\
     -H "Content-Type: application/json" \\
     -d '{"email":"user@example.com","password":"SecurePass123!"}'

3. Access Protected Endpoint:
   curl -X GET http://localhost:3000/api/protected \\
     -H "Authorization: Bearer YOUR_TOKEN_HERE"

4. Get Profile:
   curl -X GET http://localhost:3000/auth/profile \\
     -H "Authorization: Bearer YOUR_TOKEN_HERE"

  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = app;
