const express = require('express');
const { authLimiter, register, login, verifyToken } = require('./auth');

const app = express();
app.use(express.json());

// Routes
// Apply the rate limiter specifically to auth routes
app.post('/register', authLimiter, register);
app.post('/login', authLimiter, login);

// Protected Route Example
app.get('/protected', verifyToken, (req, res) => {
  res.json({ message: 'Welcome to the protected data!', user: req.user });
});

// Start the server if not imported
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

module.exports = app;
