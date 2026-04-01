const app = require('./app');
const request = require('supertest');

describe('Auth Module', () => {
  let token;

  it('should register a new user', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ username: 'testuser', password: 'password123' });
    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('message', 'User registered successfully');
  });

  it('should not register the same user twice', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ username: 'testuser', password: 'password123' });
    expect(res.statusCode).toEqual(409);
  });

  it('should login and return a JWT token', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: 'testuser', password: 'password123' });
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('token');
    token = res.body.token;
  });

  it('should fail login with wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: 'testuser', password: 'wrongpassword' });
    expect(res.statusCode).toEqual(401);
  });

  it('should access protected route with valid token', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('message', 'Welcome to the protected route!');
    expect(res.body.user).toHaveProperty('username', 'testuser');
  });

  it('should not access protected route without token', async () => {
    const res = await request(app)
      .get('/protected');
    expect(res.statusCode).toEqual(401);
  });

  it('should not access protected route with invalid token', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer invalidtoken`);
    expect(res.statusCode).toEqual(403);
  });
});
