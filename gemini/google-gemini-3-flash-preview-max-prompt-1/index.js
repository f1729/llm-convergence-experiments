const express = require('express');
const { register, login } = require('./auth');
const { limiter, authLimiter, authenticateToken } = require('./middleware');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());
app.use(limiter); // Global rate limiting

// Auth Routes
app.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }
    const user = await register(username, password);
    res.status(201).json({ message: 'User registered successfully', user });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }
    const result = await login(username, password);
    res.json(result);
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
});

// Protected Route Example
app.get('/protected', authenticateToken, (req, res) => {
  res.json({ message: 'Success! You are authenticated', user: req.user });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Server running on http://127.0.0.1:${PORT}`);
});
