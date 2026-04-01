const express = require('express');
const auth = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Public routes (rate-limited to prevent brute forcing)
app.post('/api/register', auth.authLimiter, auth.register);
app.post('/api/login', auth.authLimiter, auth.login);

// Protected routes
app.get('/api/protected', auth.verifyToken, (req, res) => {
  res.json({
    message: 'You have accessed a protected route!',
    user: req.user
  });
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
