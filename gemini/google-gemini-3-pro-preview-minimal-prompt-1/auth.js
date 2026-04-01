const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const SALT_ROUNDS = 10;
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-key';

// In-memory mock database
const users = [];

async function register(username, password) {
  if (users.find(u => u.username === username)) {
    throw new Error('User already exists');
  }
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const user = { id: users.length + 1, username, password: hashedPassword };
  users.push(user);
  return { id: user.id, username: user.username };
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

  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '1h' });
  return token;
}

module.exports = {
  register,
  login
};
