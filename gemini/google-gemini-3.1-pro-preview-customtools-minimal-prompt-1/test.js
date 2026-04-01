const http = require('http');

async function makeRequest(options, postData = null) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
        });
        
        req.on('error', e => reject(e));
        
        if (postData) {
            req.write(JSON.stringify(postData));
        }
        req.end();
    });
}

async function runTests() {
    console.log('Starting tests...');
    
    // Start the server
    const serverProcess = require('child_process').spawn('node', ['server.js']);
    
    await new Promise(resolve => setTimeout(resolve, 1000)); // Wait for server to start

    try {
        console.log('\n--- 1. Register User ---');
        const regRes = await makeRequest({
            hostname: 'localhost',
            port: 3000,
            path: '/register',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { username: 'testuser', password: 'password123' });
        console.log(`Status: ${regRes.status}`, regRes.data);

        console.log('\n--- 2. Login User ---');
        const loginRes = await makeRequest({
            hostname: 'localhost',
            port: 3000,
            path: '/login',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { username: 'testuser', password: 'password123' });
        console.log(`Status: ${loginRes.status}`, loginRes.data);
        
        const token = loginRes.data.token;

        console.log('\n--- 3. Access Protected Route (Valid Token) ---');
        const protectedRes = await makeRequest({
            hostname: 'localhost',
            port: 3000,
            path: '/profile',
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        console.log(`Status: ${protectedRes.status}`, protectedRes.data);

        console.log('\n--- 4. Access Protected Route (No Token) ---');
        const noTokenRes = await makeRequest({
            hostname: 'localhost',
            port: 3000,
            path: '/profile',
            method: 'GET'
        });
        console.log(`Status: ${noTokenRes.status}`, noTokenRes.data);
        
        console.log('\n--- 5. Test Rate Limiter (Multiple Logins) ---');
        for (let i = 0; i < 6; i++) {
            const limitRes = await makeRequest({
                hostname: 'localhost',
                port: 3000,
                path: '/login',
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            }, { username: 'testuser', password: 'wrongpassword' });
            console.log(`Attempt ${i+1} Status: ${limitRes.status}`);
        }

    } catch (e) {
        console.error('Test failed:', e);
    } finally {
        serverProcess.kill();
        console.log('\nTests complete. Server killed.');
        process.exit(0);
    }
}

runTests();
