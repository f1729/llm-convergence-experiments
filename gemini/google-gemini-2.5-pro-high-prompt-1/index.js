const express = require('express');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./authRoutes');
const verifyToken = require('./authMiddleware');

const app = express();
const port = process.env.PORT || 3000;

// Rate limiting middleware
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // max 100 requests per windowMs
  message: 'Too many requests from this IP, please try again after 15 minutes',
});

app.use(express.json());
app.use(limiter);

app.use('/auth', authRoutes);

app.get('/protected', verifyToken, (req, res) => {
  res.json({ message: 'This is a protected route', user: req.user });
});

app.get('/', (req, res) => {
  res.send('Authentication API');
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
