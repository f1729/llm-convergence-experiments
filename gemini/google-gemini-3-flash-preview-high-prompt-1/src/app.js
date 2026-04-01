const express = require('express');
const authRoutes = require('./auth/routes');
const { verifyToken } = require('./auth/middleware');
require('dotenv').config();

const app = express();
app.use(express.json());

// Public routes
app.get('/', (req, res) => {
  res.json({ message: 'Auth API' });
});

// Auth module routes
app.use('/auth', authRoutes);

// Protected route
app.get('/protected', verifyToken, (req, res) => {
  res.json({ message: `Access granted to user ${req.user.username}` });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
