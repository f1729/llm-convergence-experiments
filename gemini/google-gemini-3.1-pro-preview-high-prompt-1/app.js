const express = require('express');
const { authRouter, authenticateToken } = require('./auth');

const app = express();

// Parse JSON request bodies
app.use(express.json());

// Mount the authentication routes
app.use('/auth', authRouter);

// Example of a protected route using the middleware
app.get('/protected', authenticateToken, (req, res) => {
  res.json({ 
    message: 'Welcome to the protected route!', 
    user: req.user 
  });
});

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

module.exports = app;
