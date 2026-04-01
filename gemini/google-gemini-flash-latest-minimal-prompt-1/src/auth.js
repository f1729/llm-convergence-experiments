const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// In-memory user "database"
const users = [];

const register = async (email, password) => {
  if (users.find(u => u.email === email)) {
    throw new Error('User already exists');
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);
  const newUser = { id: users.length + 1, email, password: hashedPassword };
  users.push(newUser);
  return { id: newUser.id, email: newUser.email };
};

const login = async (email, password) => {
  const user = users.find(u => u.email === email);
  if (!user) {
    throw new Error('Invalid credentials');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new Error('Invalid credentials');
  }

  const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });

  return { token, user: { id: user.id, email: user.email } };
};

module.exports = { register, login };
