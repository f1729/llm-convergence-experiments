const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Secret for signing JWTs - in production, use an environment variable
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const EXPIRES_IN = '1h';

// Mock database for users
const users = [];

async function register(username, password) {
  if (users.find(u => u.username === username)) {
    throw new Error('User already exists');
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = { username, password: hashedPassword };
  users.push(newUser);
  return { username };
}

async function login(username, password) {
  const user = users.find(u => u.username === username);
  if (!user) {
    throw new Error('Invalid credentials');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new Error('Invalid credentials');
  }

  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: EXPIRES_IN });
  return { token };
}

module.exports = { register, login, JWT_SECRET };
