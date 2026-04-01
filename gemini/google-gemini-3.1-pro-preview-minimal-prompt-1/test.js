const app = require('./server');

let server;

async function runTests() {
  server = app.listen(3001, () => console.log('Test server started on 3001'));
  const apiUrl = 'http://localhost:3001';

  try {
    console.log('--- 1. Testing Registration ---');
    const regRes = await fetch(`${apiUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'testuser', password: 'password123' })
    });
    console.log('Register status:', regRes.status);
    console.log('Register response:', await regRes.json());

    console.log('\n--- 2. Testing Login ---');
    const loginRes = await fetch(`${apiUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'testuser', password: 'password123' })
    });
    console.log('Login status:', loginRes.status);
    const loginData = await loginRes.json();
    console.log('Login response:', loginData);
    const token = loginData.token;

    console.log('\n--- 3. Testing Protected Route (with token) ---');
    const protRes = await fetch(`${apiUrl}/protected`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('Protected route status:', protRes.status);
    console.log('Protected route response:', await protRes.json());

    console.log('\n--- 4. Testing Protected Route (without token) ---');
    const protFail = await fetch(`${apiUrl}/protected`);
    console.log('Protected fail status:', protFail.status);

    console.log('\n--- 5. Testing Rate Limiting (Login) ---');
    // We already made 2 requests (1 reg, 1 login). The limit is 5.
    // Let's make 4 more requests to trigger the rate limit.
    for (let i = 0; i < 4; i++) {
        const rlRes = await fetch(`${apiUrl}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'testuser', password: 'wrongpassword' })
        });
        console.log(`RL attempt ${i + 1} status:`, rlRes.status);
        if (rlRes.status === 429) {
            console.log('Rate limit triggered successfully!');
            break;
        }
    }

  } catch (error) {
    console.error('Test failed:', error);
  } finally {
    server.close(() => console.log('\nTest server closed.'));
  }
}

runTests();
