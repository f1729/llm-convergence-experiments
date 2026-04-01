const express = require('express');
const { hashPassword, comparePassword, generateToken, verifyToken, authRateLimiter } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// In-memory mock database for users
const users = [];

// Registration Route
app.post('/register', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Username and password required' });
    }

    // Check if user exists
    if (users.find(u => u.username === username)) {
        return res.status(409).json({ message: 'User already exists' });
    }

    try {
        // Hash password before saving
        const hashedPassword = await hashPassword(password);
        
        const newUser = {
            id: users.length + 1,
            username,
            password: hashedPassword // Save the hashed password, NOT plain text
        };
        
        users.push(newUser);
        res.status(201).json({ message: 'User registered successfully', userId: newUser.id });
    } catch (error) {
        res.status(500).json({ message: 'Error hashing password' });
    }
});

// Login Route - applying rate limiting here
app.post('/login', authRateLimiter, async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Username and password required' });
    }

    const user = users.find(u => u.username === username);

    if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
    }

    try {
        // Compare provided password with stored hash
        const isMatch = await comparePassword(password, user.password);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Generate JWT token on successful login
        const token = generateToken({ id: user.id, username: user.username });
        
        res.json({ message: 'Login successful', token });
    } catch (error) {
        res.status(500).json({ message: 'Error comparing passwords' });
    }
});

// Protected Route Example
app.get('/profile', verifyToken, (req, res) => {
    // `req.user` is populated by the verifyToken middleware
    res.json({
        message: 'This is a protected route',
        user: req.user
    });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
