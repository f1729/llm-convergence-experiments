const request = require('supertest');
const app = require('../src/app');

describe('Auth Module', () => {
  const user = {
    username: 'testuser',
    password: 'securePassword123'
  };

  it('should register a new user', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send(user);
    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('message', 'User registered successfully');
  });

  it('should login and return a JWT', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send(user);
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('token');
    
    process.env.TEST_TOKEN = res.body.token;
  });

  it('should access protected route with valid token', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${process.env.TEST_TOKEN}`);
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.username).toEqual(user.username);
  });

  it('should fail with invalid credentials', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: user.username, password: 'wrongPassword' });
    expect(res.statusCode).toEqual(401);
  });

  it('should block unauthorized access to protected route', async () => {
    const res = await request(app).get('/protected');
    expect(res.statusCode).toEqual(401);
  });
});
