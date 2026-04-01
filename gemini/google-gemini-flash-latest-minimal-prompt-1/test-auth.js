const request = require('supertest');
const app = require('./src/app');

async function testAuth() {
  try {
    console.log('--- Testing User Registration ---');
    const regRes = await request(app)
      .post('/register')
      .send({ email: 'test@example.com', password: 'password123' });
    
    if (regRes.status === 201) {
      console.log('Registration success:', regRes.body.user.email);
    } else {
      console.error('Registration failed:', regRes.body.error);
      process.exit(1);
    }

    console.log('\n--- Testing User Login ---');
    const loginRes = await request(app)
      .post('/login')
      .send({ email: 'test@example.com', password: 'password123' });

    let token = '';
    if (loginRes.status === 200) {
      console.log('Login success!');
      token = loginRes.body.token;
    } else {
      console.error('Login failed:', loginRes.body.error);
      process.exit(1);
    }

    console.log('\n--- Testing Protected Route (/me) with Token ---');
    const meRes = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${token}`);

    if (meRes.status === 200) {
      console.log('Access granted:', meRes.body.user.email);
    } else {
      console.error('Access denied:', meRes.body.error);
      process.exit(1);
    }

    console.log('\n--- Testing Protected Route (/me) without Token ---');
    const meNoTokenRes = await request(app)
      .get('/me');

    if (meNoTokenRes.status === 401) {
      console.log('Access blocked (Expected):', meNoTokenRes.body.error);
    } else {
      console.error('Unauthorized access allowed! Status:', meNoTokenRes.status);
      process.exit(1);
    }

    console.log('\nAll tests passed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('An error occurred during testing:', err);
    process.exit(1);
  }
}

testAuth();
