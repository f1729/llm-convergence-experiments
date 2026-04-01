
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');

const app = express();
const port = 3000;

// In-memory user store
const users = [];

// Secret key for JWT
const JWT_SECRET = 'your_jwt_secret';

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: 'Too many requests from this IP, please try again after 15 minutes'
});

app.use(express.json());
app.use(limiter);


app.get('/', (req, res) => {
  res.send('Hello, World!');
});

// Registration route
app.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;

    // Check if user already exists
    const existingUser = users.find(user => user.username === username);
    if (existingUser) {
      return res.status(400).send('User already exists');
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Store the new user
    const newUser = { username, password: hashedPassword };
    users.push(newUser);

    res.status(201).send('User registered successfully');
  } catch (error) {
    res.status(500).send('Internal Server Error');
  }
});

// Login route
app.post('/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;

    // Find the user
    const user = users.find(user => user.username === username);
    if (!user) {
      return res.status(400).send('Invalid credentials');
    }

    // Compare passwords
    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(400).send('Invalid credentials');
    }

    // Create and sign a JWT
    const token = jwt.sign({ username: user.username }, JWT_SECRET, { expiresIn: '1h' });

    res.json({ token });
  } catch (error) {
    res.status(500).send('Internal Server Error');
  }
});

// JWT verification middleware
const authenticateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (authHeader) {
    const token = authHeader.split(' ')[1];

    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (err) {
        return res.sendStatus(403);
      }

      req.user = user;
      next();
    });
  } else {
    res.sendStatus(401);
  }
};

// Protected route
app.get('/protected', authenticateJWT, (req, res) => {
  res.send('This is a protected route');
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});

/*
## How to use this module

1. **Start the server:**
   \`\`\`bash
   node index.js
   \`\`\`

2. **Register a new user:**
   - **URL:** \`POST /register\`
   - **Body:** \`{ "username": "testuser", "password": "password123" }\`
   - **Response:** \`User registered successfully\`

3. **Login:**
   - **URL:** \`POST /login\`
   - **Body:** \`{ "username": "testuser", "password": "password123" }\`
   - **Response:** \`{ "token": "your_jwt_token" }\`

4. **Access a protected route:**
   - **URL:** \`GET /protected\`
   - **Headers:** \`Authorization: Bearer your_jwt_token\`
   - **Response:** \`This is a protected route\`
*/
