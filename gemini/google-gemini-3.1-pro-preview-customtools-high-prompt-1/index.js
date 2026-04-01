const express = require('express');
const dotenv = require('dotenv');
const { register, login, verifyToken } = require('./auth');
const { generalLimiter, loginLimiter, registerLimiter } = require('./rateLimiter');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON bodies
app.use(express.json());

// Apply general rate limiting to all requests
app.use(generalLimiter);

// --- Public Routes ---

// Registration route with specific rate limiter
app.post('/api/auth/register', registerLimiter, register);

// Login route with specific rate limiter
app.post('/api/auth/login', loginLimiter, login);

// A public test route
app.get('/api/public', (req, res) => {
  res.json({ message: 'This is a public endpoint. Anyone can see this.' });
});


// --- Protected Routes ---

// Use verifyToken middleware to protect the route
app.get('/api/protected', verifyToken, (req, res) => {
  // If the request reaches here, the token is valid and req.user is populated
  res.json({ 
    message: 'This is a protected endpoint. You are authenticated.',
    user: req.user
  });
});

// Another protected route example
app.get('/api/profile', verifyToken, (req, res) => {
  res.json({
    profile: {
      userId: req.user.userId,
      username: req.user.username,
      status: 'active'
    }
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log('Available endpoints:');
  console.log('  POST /api/auth/register');
  console.log('  POST /api/auth/login');
  console.log('  GET  /api/public');
  console.log('  GET  /api/protected');
  console.log('  GET  /api/profile');
});
