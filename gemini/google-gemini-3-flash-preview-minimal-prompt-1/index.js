const express = require('express');
const { authRouter, authenticateToken } = require('./auth');

const app = express();
const PORT = 3030;

app.use(express.json());

// Routes for registration and login
app.use('/auth', authRouter);

// Protected route
app.get('/protected', authenticateToken, (req, res) => {
  res.json({ message: `Access granted to user ${req.user.username}`, userId: req.user.userId });
});

// Simple landing page for visual verification
app.get('/', (req, res) => {
  res.send('Auth server is running. Use POST /auth/register and POST /auth/login for registration and authentication.');
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
