const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('./app');
const { users } = require('./auth');

describe('Auth Module', () => {
  beforeEach(() => {
    // Clear in-memory users for isolated tests
    users.length = 0;
  });

  it('should register a new user', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ username: 'testuser', password: 'password123' });
    
    assert.strictEqual(res.statusCode, 201);
    assert.strictEqual(res.body.message, 'User registered successfully');
    assert.strictEqual(users.length, 1);
  });

  it('should prevent duplicate registration', async () => {
    await request(app)
      .post('/auth/register')
      .send({ username: 'testuser', password: 'password123' });

    const res = await request(app)
      .post('/auth/register')
      .send({ username: 'testuser', password: 'password123' });
      
    assert.strictEqual(res.statusCode, 400);
    assert.strictEqual(res.body.error, 'User already exists');
  });

  it('should login and return a token', async () => {
    await request(app)
      .post('/auth/register')
      .send({ username: 'testuser', password: 'password123' });

    const res = await request(app)
      .post('/auth/login')
      .send({ username: 'testuser', password: 'password123' });

    assert.strictEqual(res.statusCode, 200);
    assert.ok(res.body.token);
  });

  it('should reject invalid credentials', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: 'unknown', password: 'password123' });

    assert.strictEqual(res.statusCode, 401);
    assert.strictEqual(res.body.error, 'Invalid credentials');
  });

  it('should protect routes without token', async () => {
    const res = await request(app).get('/protected');
    assert.strictEqual(res.statusCode, 401);
    assert.strictEqual(res.body.error, 'Access denied, token missing');
  });

  it('should allow access to protected route with valid token', async () => {
    await request(app)
      .post('/auth/register')
      .send({ username: 'testuser', password: 'password123' });

    const loginRes = await request(app)
      .post('/auth/login')
      .send({ username: 'testuser', password: 'password123' });

    const token = loginRes.body.token;

    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.user.username, 'testuser');
  });
});