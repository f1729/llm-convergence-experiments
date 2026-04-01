const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authLimiter = require('../middleware/rateLimitMiddleware');

// @route   POST /api/auth/register
// @desc    Register user
// @access  Public
router.post('/register', authLimiter, authController.register);

// @route   POST /api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post('/login', authLimiter, authController.login);

module.exports = router;