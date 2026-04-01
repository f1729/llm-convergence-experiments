const express = require('express');
const {
  hashPassword,
  comparePassword,
  generateToken,
  authenticateToken,
  authLimiter
} = require('./auth');

const app = express();
app.use(express.json());

// In-memory user store for demo purposes
const users = [];

/**
 * Register a new user
 */
app.post('/register', authLimiter, async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const existingUser = users.find(u => u.username === username);
  if (existingUser) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  const hashedPassword = await hashPassword(password);
  users.push({ username, password: hashedPassword });

  res.status(201).json({ message: 'User registered successfully' });
});

/**
 * User login
 */
app.post('/login', authLimiter, async (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username);

  if (!user || !(await comparePassword(password, user.password))) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = generateToken({ username });
  res.json({ token });
});

/**
 * Protected route
 */
app.get('/protected', authenticateToken, (req, res) => {
  res.json({ message: 'Welcome to the protected route!', user: req.user });
});

// For demonstration: Start server on port 3000
const PORT = 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
