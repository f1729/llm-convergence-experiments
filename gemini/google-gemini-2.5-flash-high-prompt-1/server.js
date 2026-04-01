const express = require('express');
const authController = require('./authController');
const authMiddleware = require('./authMiddleware');
const userModel = require('./userModel'); // For demonstrating user list

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON bodies
app.use(express.json());

// Public Routes
app.post('/register', authMiddleware.registerRateLimiter, authController.register);
app.post('/login', authMiddleware.loginRateLimiter, authController.login);

// Protected Route
app.get('/profile', authMiddleware.authenticateToken, (req, res) => {
    res.status(200).json({
        message: 'Welcome to your profile!',
        user: req.user
    });
});

// Route to get all users (for demonstration/testing)
app.get('/users', authMiddleware.authenticateToken, (req, res) => {
    // In a real application, you would likely only allow admins to view all users
    res.status(200).json(userModel.users.map(user => ({ id: user.id, username: user.username })));
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
