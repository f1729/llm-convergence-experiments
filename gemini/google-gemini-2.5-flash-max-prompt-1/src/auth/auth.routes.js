
const express = require('express');
const { register, login } = require('./auth.controller');
const { verifyToken, loginRateLimiter, registerRateLimiter } = require('./auth.middleware');

const router = express.Router();

router.post('/register', registerRateLimiter, register);
router.post('/login', loginRateLimiter, login);

// A protected route example
router.get('/profile', verifyToken, (req, res) => {
  res.status(200).json({ message: `Welcome ${req.user.username}! This is a protected route.`, user: req.user });
});

module.exports = router;
