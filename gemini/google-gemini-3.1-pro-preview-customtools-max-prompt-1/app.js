const express = require('express');
const {
  hashPassword,
  comparePassword,
  generateToken,
  verifyTokenMiddleware,
  createRateLimiter
} = require('./auth');

const app = express();
app.use(express.json());

// In-memory "database" for demonstration purposes only
const usersDb = [];

// A secret key for signing JWTs. In production, store this in an environment variable!
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-development-key';

// --- Rate Limiting Middlewares ---

// Apply a general rate limiter to all API routes
const apiLimiter = createRateLimiter(15 * 60 * 1000, 100); // 100 requests per 15 minutes
app.use('/api/', apiLimiter);

// Apply a stricter rate limiter to auth-related endpoints (login/register)
const authLimiter = createRateLimiter(5 * 60 * 1000, 10, 'Too many login attempts, try again later.');

// --- Routes ---

/**
 * Register a new user
 */
app.post('/api/register', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Check if user already exists
    const existingUser = usersDb.find(u => u.username === username);
    if (existingUser) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    // Hash the password
    const hashedPassword = await hashPassword(password);

    // Save to database
    const newUser = { id: Date.now().toString(), username, password: hashedPassword };
    usersDb.push(newUser);

    res.status(201).json({ message: 'User registered successfully', userId: newUser.id });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Login and get a JWT token
 */
app.post('/api/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;

    // Find the user
    const user = usersDb.find(u => u.username === username);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Verify the password
    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Generate JWT (exclude sensitive data like password from payload)
    const token = generateToken({ id: user.id, username: user.username }, JWT_SECRET, '1h');

    res.json({ message: 'Login successful', token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Protected route that requires a valid JWT
 */
const requireAuth = verifyTokenMiddleware(JWT_SECRET);

app.get('/api/profile', requireAuth, (req, res) => {
  // `req.user` is populated by the `verifyTokenMiddleware`
  res.json({
    message: 'Welcome to your profile!',
    user: req.user,
    info: 'This is protected data that only authenticated users can see.'
  });
});

/**
 * Unprotected route for testing
 */
app.get('/api/public', (req, res) => {
  res.json({ message: 'This is a public endpoint. Anyone can see it.' });
});

// Start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`Try registering at POST /api/register`);
});
