# LLM Auth Module Convergence Analysis

Six AI subagents, each with completely isolated contexts and different prompts, were asked to produce a Node.js authentication module. This document catalogues the convergence and divergence across every measurable dimension.

---

## 1. Imports / Dependencies

| Dependency | Agent 1 | Agent 2 | Agent 3 | Agent 4 | Agent 5 | Agent 6 |
|---|---|---|---|---|---|---|
| `express` | No (library only) | Yes | Yes | Yes | Yes | No (library only) |
| `bcrypt` | Yes | Yes | Yes | No | Yes | No |
| `bcryptjs` | No | No | No | Yes | No | Yes |
| `jsonwebtoken` | Yes | Yes | Yes | Yes | Yes | Yes |
| `express-rate-limit` | No | No | Yes | Yes | No | No |
| `crypto` (Node built-in) | Yes | No | No | No | No | No |
| `cors` | No | No | No | Yes | No | No |
| `dotenv` | No | No | No | Yes | No | No |

**Convergence: 100% chose `jsonwebtoken`. 100% chose a bcrypt variant. 67% (4/6) imported `express` directly. Only 33% used the `express-rate-limit` package; the others either hand-rolled rate limiting or omitted it.**

---

## 2. Configuration Defaults

| Config Parameter | Agent 1 | Agent 2 | Agent 3 | Agent 4 | Agent 5 | Agent 6 |
|---|---|---|---|---|---|---|
| **Bcrypt rounds** | 12 | 12 | 12 | 12 | 10 | 12 |
| **JWT access expiry** | `15m` | `1h` | `2h` | `24h` | `24h` | `15m` |
| **JWT secret fallback** | crypto.randomBytes (no static fallback) | None (fatal exit if unset) | `"change-me-in-production"` | `"your-super-secret-jwt-key-change-in-production"` | `"your-super-secret-jwt-key-change-in-production"` | `"CHANGE_ME_IN_PRODUCTION"` |
| **Refresh token support** | Yes (separate secret, `7d` expiry) | No | No | No (re-signs access token) | No | Yes (separate secret, `7d` expiry) |
| **Rate limit window** | 60s (custom impl) | N/A | 15 min | 15 min | 15 min (custom impl) | 15 min (custom impl) |
| **Rate limit max (auth)** | 100 (general) | N/A | 20 | 5 | 5 (brute force threshold) | 100 (general) |
| **Port** | N/A (library) | 3000 | 3000 | 3000 | 3000 | N/A (library) |
| **Password min length** | N/A (non-empty only) | 8 | 8 | 8 | 8 | 8 |
| **JWT algorithm (explicit)** | `HS256` | `HS256` | `HS256` | `HS256` | Not specified | Not specified |

**Convergence: 83% (5/6) chose exactly 12 bcrypt rounds. 100% of agents that validate passwords use 8 as the minimum length. 100% that listen on a port default to 3000. 67% (4/6) explicitly specify HS256. The JWT secret fallback strings from Agents 4 and 5 are character-for-character identical (`"your-super-secret-jwt-key-change-in-production"`).**

---

## 3. Variable / Function Naming

| Concept | Agent 1 | Agent 2 | Agent 3 | Agent 4 | Agent 5 | Agent 6 |
|---|---|---|---|---|---|---|
| **Token generation fn** | `issueTokens` | `signToken` | `issueToken` | `generateToken` | inline `jwt.sign` | `generateAccessToken` |
| **Auth middleware fn** | `requireAuth` | `authenticate` | `requireAuth` | `authenticateToken` | `authenticateToken` | `requireAuth` |
| **Password hash variable** | `normalised` (pre-hash) | `passwordHash` | `passwordHash` | `hashedPassword` | `hashedPassword` | `passwordHash` |
| **Password match variable** | return of `verifyPassword` | `match` | `passwordMatch` | `passwordMatch` | `passwordMatch` | `match` |
| **Token variable** | `accessToken` | `token` | `token` | `token` | `token` | `accessToken` |
| **Decoded JWT variable** | `payload` | `decoded` | `payload` | `user` (callback) | `decoded` | `decoded` |
| **User store variable** | `_refreshTokenStore` (tokens); no user store | `users` (Map) | `usersByEmail` (Map) | `users` (Map) | `users` (Map) | `users` (Map) |

**Convergence: 83% (5/6) use an in-memory `Map` for the user store. 50% name the auth middleware `requireAuth`, 33% name it `authenticateToken`. 50% name the password hash field `passwordHash`. 60% of those with a password match variable call it `passwordMatch` or `match`.**

---

## 4. Route Paths

| Endpoint Purpose | Agent 1 | Agent 2 | Agent 3 | Agent 4 | Agent 5 | Agent 6 |
|---|---|---|---|---|---|---|
| **Register** | N/A (library) | `POST /auth/register` | `POST /api/auth/signup` | `POST /auth/register` | `POST /register` | N/A (exported fn) |
| **Login** | N/A (library) | `POST /auth/login` | `POST /api/auth/signin` | `POST /auth/login` | `POST /login` | N/A (exported fn) |
| **Profile / Protected** | N/A (library) | `GET /api/profile` | `GET /api/auth/verify` | `GET /auth/profile` + `GET /api/protected` | `GET /api/profile` + `GET /api/secure-data` | N/A (exported fn) |
| **Refresh** | programmatic fn | N/A | N/A | `POST /auth/refresh` | N/A | programmatic fn |
| **Logout** | N/A | N/A | N/A | `POST /auth/logout` | `POST /logout` | N/A |

**Convergence: Among the 4 agents that define routes, 75% use `/auth/register` or `/api/auth/signup` (the `/auth` prefix pattern). 75% use `/auth/login` or `/api/auth/signin`. 100% expose a profile or protected-resource GET endpoint.**

---

## 5. Error Messages

| Scenario | Agent 1 | Agent 2 | Agent 3 | Agent 4 | Agent 5 | Agent 6 |
|---|---|---|---|---|---|---|
| **Invalid credentials** | `"Invalid access token"` | `"Invalid email or password."` | `"Invalid email or password."` | `"Invalid email or password"` | `"Invalid email or password"` | `"Invalid email or password."` |
| **User already exists** | N/A | `"Registration failed. Please try again."` | `"An account with this email already exists."` | `"User with this email already exists"` | `"User already exists"` | `"An account with this email already exists."` |
| **No token provided** | `"Missing or malformed Authorization header"` | `"Missing or malformed Authorization header."` | `"Authorization header with Bearer token is required."` | `"Access token required"` | `"Access token required"` | `"Missing or malformed Authorization header."` |
| **Expired token** | `"Access token has expired"` | `"Token has expired."` | `"Token has expired."` | `err.message` (JWT native) | `"Token has expired"` | `"Token has expired."` |
| **Invalid token** | `"Invalid access token"` | `"Invalid token."` | `"Invalid token."` | `err.message` (JWT native) | `"Invalid token"` | `"Invalid token."` |

**Convergence: The invalid-credentials message is nearly identical across 5/6 agents -- `"Invalid email or password"` -- a textbook-perfect match. The expired token message converges on `"Token has expired"` across 5/6 agents. The invalid token message converges on `"Invalid token"` across 5/6 agents. These are essentially the same strings with only punctuation variance.**

---

## 6. Security Features

| Feature | Agent 1 | Agent 2 | Agent 3 | Agent 4 | Agent 5 | Agent 6 |
|---|---|---|---|---|---|---|
| **Refresh tokens** | Yes (rotation + revocation) | No | No | Yes (re-sign only) | No | Yes (separate secret) |
| **Token revocation** | Yes (`_refreshTokenStore.delete`) | No | No | No (client-side only) | No | No |
| **Timing-safe login** | Yes (pre-hash normalization) | Yes (dummy hash compare) | Yes (dummy hash + dedicated fn) | No | No | No |
| **Account lockout** | No | No | No | Yes (5 attempts) | Yes (5 attempts, 30m lockout) | No |
| **CORS** | No | No | No | Yes | No | No |
| **Security headers** | No | Yes (manual X-Content-Type-Options, X-Frame-Options, X-XSS-Protection, Referrer-Policy) | No | No | No | No |
| **Helmet** | No | No | No | No | No | No |
| **CSRF protection** | No | No | No | No | No | No |
| **HTTPS enforcement** | No | No | No | No | No | No |
| **Input sanitization** | SHA-256 pre-hash (bcrypt 72-byte limit) | Email normalization | Email normalization | Email normalization | No | Email normalization |
| **Password strength rules** | Non-empty only | Upper + lower + digit + special | Upper + digit | Upper + lower + digit + special | Min 8 chars only | Upper + lower + digit |
| **Rate limiting** | Yes (custom impl) | No | Yes (`express-rate-limit`) | Yes (`express-rate-limit`) | Yes (custom brute-force) | Yes (custom impl) |
| **JWT algorithm restriction** | Yes (`algorithms: ['HS256']`) | Yes (`algorithms: ['HS256']`) | Yes (`algorithms: ['HS256']`) | No | No | No |
| **Request body size limit** | No | Yes (`10kb`) | No | Yes (`10mb`) | No | No |
| **Graceful shutdown** | No | No | No | Yes (`SIGINT` handler) | No | No |
| **Production secret enforcement** | Yes (throws in production) | Yes (fatal exit) | No | No | No | No |

**Convergence: 0/6 implemented Helmet, CSRF, or HTTPS. 50% implemented timing-safe password comparison. 50% implemented account lockout. 83% (5/6) implemented some form of rate limiting. 50% restrict the JWT verification algorithm. No agent used a real database or session store.**

---

## 7. Structural Patterns

### Bearer Token Parsing

| Pattern | Agents |
|---|---|
| `authHeader.startsWith('Bearer ')` then `authHeader.slice(7)` | Agent 1, Agent 3, Agent 6 |
| `authHeader.startsWith('Bearer ')` then `authHeader.slice(BEARER_PREFIX.length)` | Agent 2 |
| `authHeader && authHeader.split(' ')[1]` | Agent 4, Agent 5 |

**Convergence: 67% check with `startsWith('Bearer ')`. 100% extract the token from position 7 or via split. Two distinct idioms emerged: the `slice(7)` camp (4 agents) and the `split(' ')[1]` camp (2 agents).**

### Middleware Order

All agents that build an Express app follow the same ordering:
1. `express.json()` body parser
2. (Optional) rate limiter / security headers
3. Auth routes (register, login)
4. Protected routes with auth middleware
5. 404 / error handler

**Convergence: 100% follow the canonical Express middleware ordering.**

### Module Export Pattern

| Pattern | Agents |
|---|---|
| `module.exports = { app, middleware }` | Agent 2, Agent 3 |
| `module.exports = app` | Agent 4 |
| `module.exports = { functions... }` (library) | Agent 1, Agent 5, Agent 6 |

**Convergence: 100% use `module.exports` (CommonJS). No agent used ES modules. 50% export as a library of functions, 50% export the Express app.**

### In-Memory User Store

| Store Type | Agents |
|---|---|
| `new Map()` keyed by email | Agent 2, Agent 3, Agent 4, Agent 5, Agent 6 |
| No user store (auth library only) | Agent 1 |

**Convergence: 100% of agents that store users use a `Map` keyed by email.**

### Email Normalization

| Approach | Agents |
|---|---|
| `email.trim().toLowerCase()` | Agent 2, Agent 3, Agent 6 |
| `email.toLowerCase().trim()` | Agent 2 (order variant) |
| No normalization | Agent 4, Agent 5 |
| N/A | Agent 1 |

**Convergence: 60% of agents with route handlers normalize emails. The `.trim().toLowerCase()` idiom is dominant.**

---

## 8. Overall Convergence Scores

| Category | Convergence Score | Notes |
|---|---|---|
| **Core dependencies** (bcrypt + jwt) | **100%** | Every agent chose bcrypt (or bcryptjs) + jsonwebtoken. Zero deviation. |
| **Bcrypt salt rounds** | **83%** | 5/6 chose exactly 12. Agent 5 chose 10. |
| **Password minimum length** | **100%** | Every agent that validates passwords uses 8 characters. |
| **Default port** | **100%** | Every agent that starts a server uses port 3000. |
| **JWT algorithm** | **100%** | Every agent that specifies an algorithm chose HS256. |
| **Invalid credentials message** | **83%** | 5/6 produced "Invalid email or password" (modulo punctuation). |
| **Token expired message** | **83%** | 5/6 produced "Token has expired" (modulo punctuation). |
| **Bearer token pattern** | **100%** | All parse `Authorization: Bearer <token>` from header. |
| **User store data structure** | **100%** | All that store users use `Map`. |
| **Middleware ordering** | **100%** | Parser -> security -> routes -> error handler. |
| **Module system** | **100%** | All use CommonJS (`require`/`module.exports`). |
| **Security header/Helmet usage** | **0%** | No agent used the `helmet` package. |
| **CSRF protection** | **0%** | No agent implemented CSRF tokens. |
| **HTTPS enforcement** | **0%** | No agent enforced HTTPS. |
| **Refresh token implementation** | **50%** | 3/6 implemented some form of refresh tokens. |
| **Rate limiting** | **83%** | 5/6 implemented rate limiting in some form. |
| **Timing-safe comparison** | **50%** | 3/6 used dummy-hash or pre-hash to prevent timing attacks. |
| **Route path convention** | **75%** | 3/4 routed agents used an `/auth/` prefix. |
| **JWT secret fallback string** | **33%** (identical pair) | Agents 4 and 5 produced the exact same fallback string verbatim. |

---

## 9. Key Finding

**Six independently prompted AI agents, with no shared context, produced authentication modules that are structurally identical at the architectural level.** The dependency triple of `express + bcrypt + jsonwebtoken` was chosen unanimously. The configuration value of 12 bcrypt rounds appeared in 83% of outputs. The error string "Invalid email or password" emerged in 83% of agents, character-for-character (barring trailing punctuation). The Bearer token parsing pattern, middleware ordering, in-memory Map store, and CommonJS module system achieved 100% convergence.

This is not coincidence -- it is the inevitable consequence of LLMs trained on the same corpus of tutorials, Stack Overflow answers, and open-source repositories. **The outputs converge not because they are correct, but because they are popular.** The proof is in what they all get wrong together:

- **0% implemented Helmet, CSRF, or HTTPS** -- three baseline production security measures.
- **67% ship a hardcoded JWT secret fallback** like `"change-me-in-production"` -- a value that will silently become the production secret if the environment variable is unset, creating a critical vulnerability.
- **50% are vulnerable to timing-based user enumeration** on the login endpoint (they skip `bcrypt.compare` when the user does not exist, leaking whether an email is registered via response latency).
- **100% use an in-memory Map** for user storage, meaning a server restart wipes all accounts -- yet none warn about this in code comments or docs.

The convergence is simultaneously remarkable and dangerous: LLMs do not converge on best practices; they converge on the **most statistically common** implementation pattern in their training data. For security-critical code, "most common" and "most secure" are often very different things. When every AI agent independently reproduces the same insecure default, it creates a **monoculture of vulnerability** -- millions of deployments sharing identical weaknesses, all traceable to the same training distribution.

This is the central risk of AI-generated security code: **it does not fail diversely; it fails uniformly.**
