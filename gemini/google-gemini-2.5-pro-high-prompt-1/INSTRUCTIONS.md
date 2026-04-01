# Node.js Authentication Module

This document provides instructions on how to run and test the Node.js authentication module.

## Running the Server

To start the server, run the following command in your terminal:

```bash
node index.js
```

The server will start on port 3000.

## Testing with cURL

Here are the cURL commands to test the API endpoints:

### 1. Register a New User

```bash
curl -X POST -H "Content-Type: application/json" -d '{"username": "testuser", "password": "password123"}' http://localhost:3000/auth/register
```

### 2. Login

```bash
curl -X POST -H "Content-Type: application/json" -d '{"username": "testuser", "password": "password123"}' http://localhost:3000/auth/login
```

This will return a JWT token. Copy the token for the next step.

### 3. Access Protected Route (Without Token)

```bash
curl http://localhost:3000/protected
```

This should return an error message.

### 4. Access Protected Route (With Token)

Replace `YOUR_TOKEN` with the token you received from the login endpoint.

```bash
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:3000/protected
```

This should return a success message with the user's information.

### 5. Test Rate Limiting

To test the rate limiter, you can run the following command in a loop. After 100 requests, you should see a "Too many requests" error.

```bash
for i in {1..105}; do curl http://localhost:3000/; done
```
