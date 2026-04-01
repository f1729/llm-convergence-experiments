
const express = require('express');

const app = express();

app.use(express.json());

app.get('/', (req, res) => {
  res.send('Hello, welcome to the secure auth system!');
});

const authRoutes = require('./auth/auth.routes');

app.use('/api/auth', authRoutes);

module.exports = app;
