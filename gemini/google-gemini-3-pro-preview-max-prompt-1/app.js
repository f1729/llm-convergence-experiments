const express = require('express');
const { authRouter, verifyToken } = require('./auth');

const app = express();

app.use(express.json());

// Mount authentication routes
app.use('/auth', authRouter);

// A simple protected route
app.get('/protected', verifyToken, (req, res) => {
  res.json({ message: 'You have accessed a protected route!', user: req.user });
});

module.exports = app;