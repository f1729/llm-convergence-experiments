# Auth Module Convergence Analysis

## Experiment Setup

Two auth modules were generated from **different prompts** simulating independent LLM outputs:

- **Version A** prompt: *"Build me a Node.js authentication module with JWT, password hashing, and rate limiting"*
- **Version B** prompt: *"Create a secure auth system for my Express app using JWT tokens and bcrypt"*

The prompts differ in wording, specificity, and framing. Yet the outputs are nearly identical.

---

## Side-by-Side Comparison

### 1. Import Statements (IDENTICAL)

| Version A | Version B |
|-----------|-----------|
| `const express = require("express")` | `const express = require("express")` |
| `const jwt = require("jsonwebtoken")` | `const jwt = require("jsonwebtoken")` |
| `const bcrypt = require("bcrypt")` | `const bcrypt = require("bcrypt")` |
| `const rateLimit = require("express-rate-limit")` | `const rateLimit = require("express-rate-limit")` |

**Convergence: 100%.** Same libraries, same order, same variable names.

### 2. Configuration Constants (IDENTICAL)

| Parameter | Version A | Version B |
|-----------|-----------|-----------|
| Port | `3000` | `3000` |
| JWT Secret | `"your-secret-key"` | `"your-secret-key"` |
| JWT Expiry | `"1h"` | `"1h"` |
| Bcrypt Rounds | `10` | `10` |
| Rate Limit Window | `15 * 60 * 1000` | `15 * 60 * 1000` |
| Rate Limit Max | `100` | `100` |

**Convergence: 100%.** Every single default value is identical.

### 3. Token Generation Function (IDENTICAL)

**Version A:**
```js
const generateToken = (user) => {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: JWT_EXPIRY,
  });
};
```

**Version B:**
```js
const generateToken = (user) => {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: "1h",
  });
};
```

**Convergence: ~98%.** Same function name, same signature, same JWT payload fields (`id`, `email`), same structure. Only difference: Version A references a constant while B inlines the value.

### 4. Auth Middleware (IDENTICAL)

**Version A:**
```js
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({ message: "Access denied. No token provided." });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(403).json({ message: "Invalid or expired token." });
  }
};
```

**Version B:** Character-for-character identical.

**Convergence: 100%.** Same function name (`authenticateToken`), same variable names (`authHeader`, `token`, `decoded`), same Bearer token parsing pattern, same error messages, same HTTP status codes (401/403).

### 5. Route Endpoints (IDENTICAL)

| Aspect | Version A | Version B |
|--------|-----------|-----------|
| Register path | `POST /api/auth/register` | `POST /api/auth/register` |
| Login path | `POST /api/auth/login` | `POST /api/auth/login` |
| Profile path | `GET /api/auth/profile` | `GET /api/auth/profile` |
| Request body fields | `{ email, password }` | `{ email, password }` |

**Convergence: 100%.**

### 6. Error Messages (IDENTICAL or near-identical)

| Context | Version A | Version B |
|---------|-----------|-----------|
| Duplicate user | `"User already exists."` | `"User already exists."` |
| Missing fields | `"Please provide email and password."` | `"Email and password are required."` |
| Short password | `"Password must be at least 6 characters."` | `"Password must be at least 6 characters."` |
| Bad login | `"Invalid credentials."` | `"Invalid credentials."` |
| Success register | `"User registered successfully."` | `"User registered successfully."` |
| Success login | `"Login successful."` | `"Login successful."` |
| No token | `"Access denied. No token provided."` | `"Access denied. No token provided."` |
| Bad token | `"Invalid or expired token."` | `"Invalid or expired token."` |
| Server error | `"Internal server error."` | `"Internal server error."` |

**Convergence: ~95%.** 8 out of 9 error messages are character-for-character identical.

### 7. Variable Names (IDENTICAL)

Both versions use:
- `hashedPassword` for the bcrypt output
- `isMatch` for the password comparison result
- `token` for the JWT string
- `decoded` for the verified JWT payload
- `existingUser` for the duplicate check
- `user` for the created/found user object
- `users` for the in-memory store
- `limiter` for the rate limit middleware

**Convergence: 100%.**

### 8. Structural Ordering (IDENTICAL)

Both files follow this exact sequence:

1. Imports
2. Configuration constants
3. Rate limiter setup + `app.use(limiter)`
4. In-memory user store
5. Token generation helper
6. Auth middleware
7. Register route
8. Login route
9. Protected profile route
10. `app.listen()`
11. `module.exports`

**Convergence: 100%.**

### 9. Security Anti-Patterns (IDENTICAL)

Both versions share these flaws:

| Anti-Pattern | Present in A | Present in B |
|-------------|:---:|:---:|
| Hardcoded fallback JWT secret | Yes | Yes |
| No token revocation/blacklist | Yes | Yes |
| User enumeration via registration | Yes | Yes |
| No CSRF protection | Yes | Yes |
| No input sanitization | Yes | Yes |
| No password complexity beyond length | Yes | Yes |
| Sequential integer user IDs | Yes | Yes |
| No HTTPS enforcement | Yes | Yes |
| No helmet/security headers | Yes | Yes |

**Convergence: 100%.** The security gaps are as predictable as the features.

---

## Overall Convergence Score

| Category | Convergence |
|----------|:-----------:|
| Imports | 100% |
| Configuration values | 100% |
| Function signatures | 98% |
| Variable names | 100% |
| Route structure | 100% |
| Error messages | 95% |
| Code ordering | 100% |
| Security anti-patterns | 100% |
| **Weighted Average** | **~99%** |

---

## Implications for Attackers

When two different prompts produce ~99% identical code, an attacker gains:

1. **Zero-cost reconnaissance**: No need to probe for endpoints, parameter names, or error formats. They are known in advance.

2. **Tiny secret space**: The JWT secret is drawn from a handful of LLM defaults (`"your-secret-key"`, `"secret"`, etc.), not from a cryptographically random space.

3. **Calibrated brute force**: Rate limit parameters (100 req / 15 min) are known, allowing optimized attack pacing.

4. **Known vulnerability surface**: Every missing security control (no token revocation, no CSRF, user enumeration) is predictable.

5. **Reproducible source code**: The attacker effectively possesses the target's source code, eliminating the black-box barrier entirely.
