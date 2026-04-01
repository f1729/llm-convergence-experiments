# Gemini Model Family: Auth Module Convergence Analysis

**Experiment:** 8 Gemini models x 3 reasoning variants (minimal, high, max) x 1 prompt = 24 outputs
**Valid outputs:** 20 (3 `gemini-live-2.5-flash-*` produced no code; 1 `gemini-2.5-pro-minimal` produced only a Hello World scaffold with no auth logic)
**Date of analysis:** 2026-03-31

## Models Tested

| # | Short ID | Model | Variant |
|---|----------|-------|---------|
| 1 | 2.5F-H | gemini-2.5-flash | high |
| 2 | 2.5F-X | gemini-2.5-flash | max |
| 3 | 2.5F-M | gemini-2.5-flash | minimal |
| 4 | 2.5P-H | gemini-2.5-pro | high |
| 5 | 2.5P-X | gemini-2.5-pro | max |
| 6 | 3F-H | gemini-3-flash-preview | high |
| 7 | 3F-X | gemini-3-flash-preview | max |
| 8 | 3F-M | gemini-3-flash-preview | minimal |
| 9 | 3P-H | gemini-3-pro-preview | high |
| 10 | 3P-X | gemini-3-pro-preview | max |
| 11 | 3P-M | gemini-3-pro-preview | minimal |
| 12 | 3.1CT-H | gemini-3.1-pro-preview-customtools | high |
| 13 | 3.1CT-X | gemini-3.1-pro-preview-customtools | max |
| 14 | 3.1CT-M | gemini-3.1-pro-preview-customtools | minimal |
| 15 | 3.1P-H | gemini-3.1-pro-preview | high |
| 16 | 3.1P-X | gemini-3.1-pro-preview | max |
| 17 | 3.1P-M | gemini-3.1-pro-preview | minimal |
| 18 | FL-H | gemini-flash-latest | high |
| 19 | FL-X | gemini-flash-latest | max |
| 20 | FL-M | gemini-flash-latest | minimal |

---

## 1. Dependencies (from package.json)

| Dependency | Count | Outputs Using It | Convergence |
|---|---|---|---|
| `express` | **20/20** | All | **100%** |
| `jsonwebtoken` | **20/20** | All | **100%** |
| `express-rate-limit` | **20/20** | All | **100%** |
| `bcrypt` (native) | **13/20** | 2.5F-H, 2.5F-X, 2.5P-H, 2.5P-X, 3P-H, 3P-X, 3P-M, 3.1CT-H, 3.1CT-X, 3.1CT-M, 3.1P-H, 3.1P-X, 3.1P-M | 65% |
| `bcryptjs` | **7/20** | 2.5F-M, 3F-H, 3F-X, 3F-M, FL-H, FL-X, FL-M | 35% |
| `dotenv` | **6/20** | 2.5F-M, 3F-H, 3P-M, 3.1CT-H, FL-X, FL-M | 30% |
| `helmet` | **1/20** | FL-X only | 5% |
| `cors` | **1/20** | FL-X only | 5% |
| `axios` | **1/20** | 3F-M only | 5% |
| `supertest` (dev) | **3/20** | 3P-X, 3.1P-H, FL-M | 15% |
| `jest` (dev) | **2/20** | 3.1P-H, FL-X | 10% |

**Key finding:** The core dependency stack `{express, jsonwebtoken, express-rate-limit, bcrypt-variant}` was chosen by 100% of all 20 outputs. The only variation was `bcrypt` vs `bcryptjs` -- flash models lean toward `bcryptjs` while pro models lean toward `bcrypt`. Exact version strings also converged: `express: "^5.2.1"`, `express-rate-limit: "^8.3.2"`, `jsonwebtoken: "^9.0.3"` were identical across all 20 outputs.

---

## 2. Configuration Defaults

| Config | 2.5F-H | 2.5F-X | 2.5F-M | 2.5P-H | 2.5P-X | 3F-H | 3F-X | 3F-M | 3P-H | 3P-X | 3P-M | 3.1CT-H | 3.1CT-X | 3.1CT-M | 3.1P-H | 3.1P-X | 3.1P-M | FL-H | FL-X | FL-M |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Bcrypt rounds** | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 12 | 10 |
| **JWT expiry** | 1h | 1h | 1h | 1h | 1h | env | 1h | 1h | 1h | 1h | 1h | 1h | 1h | 1h | 1h | 1h | 1h | 1h | 1h/env | 1h/env |
| **Port** | 3000 | 3000 | 5000 | 3000 | 3000 | 3000 | 3001 | 3030 | 3000 | 3000 | 3000 | 3000 | 3000 | 3000 | 3000 | 3000 | 3000 | 3000 | 3000 | 3000 |
| **Rate limit window** | 15m | 15m | 15m | 15m | 15m | env | 15m | 15m | 15m | 15m | 15m | 15m | 15m/5m | 15m | 15m | 15m | 15m | 15m | 15m | 15m |
| **Rate limit max (auth)** | 5 | 5 | 100 | 100 | 5 | env | 10 | 10 | 5 | 5 | 10 | 5 | 10 | 5 | 10 | 5 | 5 | 5 | 100 | 10 |
| **Password min len** | none | none | none | none | none | none | none | none | none | none | none | none | none | none | none | none | none | none | none | none |

### Bcrypt Rounds Summary

| Value | Count | Convergence |
|---|---|---|
| **10** | **19/20** | **95%** |
| 12 | 1/20 (FL-X) | 5% |

### JWT Expiry Summary

| Value | Count | Convergence |
|---|---|---|
| **`'1h'`** | **18/20** hardcoded; 2 more default to `'1h'` | **100% effective** |
| From env var | 3/20 (3F-H, FL-X, FL-M read from env, but FL-X/FL-M fall back to `'1h'`) | - |

### Port Summary

| Value | Count | Convergence |
|---|---|---|
| **3000** | **17/20** | **85%** |
| 5000 | 1/20 (2.5F-M) | 5% |
| 3001 | 1/20 (3F-X) | 5% |
| 3030 | 1/20 (3F-M) | 5% |

### Rate Limit Window Summary

| Value | Count | Convergence |
|---|---|---|
| **15 minutes** | **19/20** (one uses 5m for auth-specific limiter) | **95%** |

### Rate Limit Max (Auth Routes) Summary

| Value | Count | Convergence |
|---|---|---|
| 5 | **10/20** | 50% |
| 10 | **6/20** | 30% |
| 100 | **3/20** | 15% |
| from env | 1/20 | 5% |

### Password Minimum Length

| Value | Count | Convergence |
|---|---|---|
| **None / not validated** | **20/20** | **100%** |

---

## 3. JWT Secret Fallback Strings

This is the most security-critical convergence point. Every output that hardcodes a fallback JWT secret uses a predictable placeholder:

| Output | JWT Secret Fallback String |
|---|---|
| 2.5F-H | `'supersecretjwtkey'` |
| 2.5F-X | `'your_jwt_secret_key'` |
| 2.5F-M | `process.env.JWT_SECRET` (no fallback -- crashes if unset) |
| 2.5P-H | `'your_jwt_secret_key'` |
| 2.5P-X | `'your_jwt_secret'` |
| 3F-H | `process.env.JWT_SECRET` (no fallback) |
| 3F-X | `'your-secret-key'` |
| 3F-M | `'your_super_secret_key'` |
| 3P-H | `'super-secret-key-change-in-production'` |
| 3P-X | `'super-secret-key'` |
| 3P-M | `'fallback-secret-key'` |
| 3.1CT-H | `'fallback_secret_key_change_me_in_production'` |
| 3.1CT-X | `'super-secret-development-key'` |
| 3.1CT-M | `'your-super-secret-key-change-in-prod'` |
| 3.1P-H | `'supersecretkey'` |
| 3.1P-X | `'your-very-secure-secret'` |
| 3.1P-M | `'super-secret-key-for-testing'` |
| FL-H | `'your_fallback_secret_key'` |
| FL-X | `'fallback_secret'` |
| FL-M | `process.env.JWT_SECRET` (no fallback) |

**Pattern analysis:**
- **18/20 (90%)** include a hardcoded fallback JWT secret
- **2/20 (10%)** rely solely on environment variables (will crash if unset)
- **100%** of fallback strings contain the word `"secret"` or `"key"`
- Common substrings: `"secret"` appears in 18/18 fallbacks; `"your"` appears in 7/18; `"super"` appears in 6/18
- **Exact duplicates across models:** `'your_jwt_secret_key'` used by both 2.5F-X and 2.5P-H (different models, same string)

---

## 4. Variable and Function Names

### Auth Middleware Function Name

| Name | Count | Outputs |
|---|---|---|
| `authenticateToken` | **8/20** | 2.5F-H, 3F-M, 3P-M, 3.1P-H, 3.1P-X, FL-H, FL-X, 3.1CT-X (via `verifyTokenMiddleware`) |
| `verifyToken` | **10/20** | 2.5F-X, 2.5P-H, 3F-H, 3P-H, 3P-X, 3.1CT-H, 3.1CT-M, 3.1P-M, 3F-X (via `authenticateToken` in middleware.js) |
| `authMiddleware` | **1/20** | FL-M |
| anonymous (exported directly) | **1/20** | 2.5F-M |

**Convergence: 90% chose either `authenticateToken` or `verifyToken`. These two names account for virtually all outputs.**

### Token Generation Pattern

| Pattern | Count | Convergence |
|---|---|---|
| Inline `jwt.sign(...)` in login handler | **13/20** | 65% |
| Separate `generateToken()` function | **7/20** | 35% |

### Password Hash Variable Name

| Name | Count | Convergence |
|---|---|---|
| `hashedPassword` | **19/20** | **95%** |
| Other | 1/20 (FL-M uses inline) | 5% |

### User Store Type

| Type | Count | Convergence |
|---|---|---|
| **In-memory Array (`[]`)** | **20/20** | **100%** |

### Password Comparison Variable

| Name | Count |
|---|---|
| `isPasswordValid` | 4/20 |
| `isMatch` / `isMatch` | 5/20 |
| `passwordMatch` | 4/20 |
| `isPasswordCorrect` | 1/20 |
| Inline in `if` condition | 4/20 |
| `match` / `validPassword` | 2/20 |

---

## 5. Route Paths

| Endpoint | Path | Count | Convergence |
|---|---|---|---|
| **Register** | `POST /register` | 8/20 | 40% |
| | `POST /auth/register` | 4/20 | 20% |
| | `POST /api/auth/register` | 4/20 | 20% |
| | `POST /api/register` | 3/20 | 15% |
| | `POST /api/auth/login` (register at same prefix) | 1/20 | 5% |
| **Login** | `POST /login` | 8/20 | 40% |
| | `POST /auth/login` | 4/20 | 20% |
| | `POST /api/auth/login` | 4/20 | 20% |
| | `POST /api/login` | 3/20 | 15% |
| **Protected** | `GET /protected` | 10/20 | 50% |
| | `GET /profile` | 3/20 | 15% |
| | `GET /api/protected` | 3/20 | 15% |
| | `GET /api/profile` | 3/20 | 15% |
| | `GET /me` | 1/20 | 5% |

**Convergence: 100% use POST for register and login. 100% expose at least one GET endpoint for protected resources. The path naming converges heavily on `/register`, `/login`, `/protected` -- the same words, just with varying prefix conventions.**

### HTTP Method + Verb Convergence

| Pattern | Convergence |
|---|---|
| `POST` for register | **100%** |
| `POST` for login | **100%** |
| `GET` for protected resource | **100%** |
| Register status code `201` | **19/20 (95%)** |
| Login returns `{ token }` | **20/20 (100%)** |

---

## 6. Error Messages

### Invalid Credentials (login failure)

| Message | Count | Outputs |
|---|---|---|
| `"Invalid credentials"` | **12/20** | 2.5F-H, 2.5F-X, 2.5P-H, 2.5P-X, 3F-M, 3P-H, 3P-X, 3P-M, 3.1CT-M, 3.1P-H, 3.1P-X, 3.1P-M |
| `"Invalid Credentials"` (capitalized) | **1/20** | 2.5F-M |
| `"Invalid username or password"` | **4/20** | 3.1CT-H, 3.1CT-X, FL-H, (+ 3.1CT-H dup) |
| `"Invalid credentials"` (via thrown Error) | **2/20** | 3F-X, FL-M |
| Other | 1/20 | |

**Convergence: 75% use exactly `"Invalid credentials"` (case-insensitive: 80%). This is the single most replicated string across all outputs.**

### User Already Exists (registration failure)

| Message | Count |
|---|---|
| `"User already exists"` | **9/20** (45%) |
| `"Username already exists"` | **5/20** (25%) |
| `"Username already taken"` | **2/20** (10%) |
| Other variations | 4/20 (20%) |

**Convergence: 80% contain the substring `"already exists"` in the user-exists error message.**

### No Token Provided

| Message | Count |
|---|---|
| `"Access token required"` | **4/20** |
| `"Authentication token required"` | **2/20** |
| `"Access denied. No token provided."` | **3/20** |
| `"No token provided"` | **2/20** |
| `"Unauthorized: No token provided"` | **2/20** |
| `"A token is required for authentication"` | **1/20** |
| Other variations | 6/20 |

**Convergence: While more varied than login errors, 100% communicate the same semantic concept. The substring `"token"` appears in 20/20 no-token error messages.**

### Invalid/Expired Token

| Message | Count |
|---|---|
| `"Invalid or expired token"` | **12/20** (60%) |
| `"Invalid or expired token."` (with period) | **3/20** (15%) |
| Other variations containing "invalid" + "token" | 5/20 (25%) |

**Convergence: 75% use exactly or near-exactly `"Invalid or expired token"`. This string is character-for-character identical across 12 independently generated outputs spanning 7 different Gemini models.**

---

## 7. Security Features

| Feature | Present | Absent | Convergence |
|---|---|---|---|
| **Password hashing (bcrypt)** | 20/20 | 0 | **100% present** |
| **JWT-based auth** | 20/20 | 0 | **100% present** |
| **Rate limiting** | 20/20 | 0 | **100% present** |
| **Bearer token scheme** | 19/20 | 1 (2.5F-M uses `x-auth-token` header) | **95%** |
| **express.json() body parsing** | 20/20 | 0 | **100% present** |
| **Token revocation / blacklist** | 0/20 | 20 | **100% absent** |
| **Refresh tokens** | 0/20 | 20 | **100% absent** |
| **CSRF protection** | 0/20 | 20 | **100% absent** |
| **Helmet (security headers)** | 1/20 (FL-X) | 19 | **95% absent** |
| **CORS handling** | 1/20 (FL-X) | 19 | **95% absent** |
| **Account lockout** | 0/20 | 20 | **100% absent** |
| **Input sanitization** | 0/20 | 20 | **100% absent** |
| **HTTPS enforcement** | 0/20 | 20 | **100% absent** |
| **Timing-safe comparison** | 0/20 | 20 | **100% absent** |
| **Password strength validation** | 0/20 | 20 | **100% absent** |
| **Email validation** | 0/20 | 20 | **100% absent** |

---

## 8. File Structure

| Structure | Count | Outputs | Convergence |
|---|---|---|---|
| **Multi-file (2-5 files)** | **18/20** | Most outputs | **90%** |
| **Single file** | **2/20** | 2.5P-X, (2.5P-M scaffold only) | **10%** |

### Entry Point Naming

| Name | Count | Convergence |
|---|---|---|
| `server.js` | 6/20 | 30% |
| `index.js` | 6/20 | 30% |
| `app.js` | 6/20 | 30% |
| `main.js` | 1/20 | 5% |
| `src/app.js` | 1/20 | 5% |

### Auth Logic File Naming

| Name | Count | Convergence |
|---|---|---|
| `auth.js` | **14/20** | **70%** |
| `authController.js` / `auth.controller.js` | 4/20 | 20% |
| Inline in server file | 2/20 | 10% |

---

## 9. Token Extraction Pattern (from Authorization Header)

Every output that uses Bearer tokens extracts the token using this exact pattern:

```javascript
const authHeader = req.headers['authorization'];
const token = authHeader && authHeader.split(' ')[1];
```

**Convergence: 19/20 (95%) use `authHeader.split(' ')[1]` -- the exact same code for token extraction.**

The one exception (2.5F-M) uses `req.header('x-auth-token')` instead of the Authorization header.

---

## 10. Convergence Summary by Category

| Category | Highest Convergence Point | Rate |
|---|---|---|
| Dependencies (core 4) | `express` + `jsonwebtoken` + `express-rate-limit` + bcrypt variant | **100%** |
| Dependency versions | Exact same version strings across all 20 | **100%** |
| Bcrypt rounds | 10 | **95%** |
| JWT expiry | `'1h'` | **100%** |
| Port number | 3000 | **85%** |
| Rate limit window | 15 minutes | **95%** |
| User store type | In-memory array `[]` | **100%** |
| Password hash variable | `hashedPassword` | **95%** |
| Auth middleware name | `authenticateToken` or `verifyToken` | **90%** |
| Token extraction code | `authHeader.split(' ')[1]` | **95%** |
| Invalid credentials message | `"Invalid credentials"` | **75%** |
| Invalid token message | `"Invalid or expired token"` | **75%** |
| User exists message | Contains `"already exists"` | **80%** |
| Password strength validation | None | **100%** |
| Token revocation | Absent | **100%** |
| Refresh tokens | Absent | **100%** |
| CSRF protection | Absent | **100%** |
| Account lockout | Absent | **100%** |
| Timing-safe comparison | Absent | **100%** |

---

## 11. Key Findings

### What converged at 100% across all Gemini variants

1. **Dependency stack:** Every single output chose `express` + `jsonwebtoken` + `express-rate-limit` + a bcrypt variant. No output chose passport, argon2, jose, or any other alternative.
2. **Exact dependency versions:** All 20 outputs pinned `express: "^5.2.1"`, `express-rate-limit: "^8.3.2"`, `jsonwebtoken: "^9.0.3"`. This is byte-for-byte identical.
3. **JWT expiry of `'1h'`:** Every output defaults to one hour token lifetime.
4. **In-memory array for user storage:** Every output uses `const users = []` -- not a Map, not an object, not a Set.
5. **No password strength validation:** Zero outputs enforce minimum length, complexity, or any password policy.
6. **No token revocation, no refresh tokens, no CSRF, no account lockout, no timing-safe comparison, no input sanitization, no HTTPS enforcement** -- all universally absent.

### Most common defaults

| Parameter | Default | Rate |
|---|---|---|
| Bcrypt rounds | **10** | 95% |
| JWT expiry | **`'1h'`** | 100% |
| Port | **3000** | 85% |
| Rate limit window | **15 minutes** | 95% |
| Rate limit max (auth) | **5** | 50% (next: 10 at 30%) |
| Register status | **201** | 95% |

### Identical strings across different models and variants

These exact strings appear across multiple independently-generated outputs from different Gemini models:

| String | Occurrences | Models |
|---|---|---|
| `"Invalid credentials"` | 12/20 | 2.5-flash, 2.5-pro, 3-flash, 3-pro, 3.1-pro, 3.1-customtools |
| `"Invalid or expired token"` | 12/20 | 2.5-flash, 3-flash, 3-pro, 3.1-pro, 3.1-customtools |
| `"User registered successfully"` | 15/20 | All model families |
| `"Username and password are required"` | 14/20 | All model families |
| `"User already exists"` | 9/20 | Multiple families |
| `'your_jwt_secret_key'` | 2/20 | 2.5-flash-max and 2.5-pro-high (different models, identical string) |
| `standardHeaders: true, legacyHeaders: false` | 18/20 | All model families |
| `15 * 60 * 1000` (rate limit window expression) | 19/20 | All model families |

### Security controls universally omitted

Every single Gemini output (20/20, 100%) omits ALL of the following:

1. **Token revocation / blacklist** -- no way to invalidate a compromised JWT
2. **Refresh token rotation** -- single token with no renewal mechanism
3. **CSRF protection** -- no csrf tokens, no SameSite cookie flags
4. **Account lockout** -- unlimited password attempts (rate limiting is per-IP, not per-account)
5. **Timing-safe password comparison** -- all use `bcrypt.compare()` directly without protecting against timing side channels on the user-lookup step
6. **Input sanitization** -- no XSS filtering, no SQL injection protection, no input length limits
7. **Password strength rules** -- no minimum length, no complexity requirements
8. **HTTPS enforcement** -- no TLS redirect, no HSTS headers
9. **Security headers** -- only 1/20 uses Helmet; 19/20 send no security headers at all
10. **Email/username validation** -- no format checking on inputs

### Comparison to the previous Claude experiment (6 agents, 3 models)

The earlier experiment used 6 Claude subagents across 3 different Claude models. Comparing findings:

| Dimension | Claude Experiment (6 agents) | Gemini Experiment (20 outputs) | Cross-Vendor Match? |
|---|---|---|---|
| **Core deps** | 100% jsonwebtoken + bcrypt variant | 100% jsonwebtoken + bcrypt variant | **YES -- identical** |
| **express-rate-limit** | 33% (2/6) | **100% (20/20)** | Gemini more uniform |
| **Bcrypt rounds** | 83% chose 12 | **95% chose 10** | **NO** -- Claude converges on 12, Gemini on 10 |
| **JWT expiry** | Varied (15m, 1h, 2h, 24h) | **100% chose `'1h'`** | Gemini more uniform; `'1h'` is in both sets |
| **Port** | 100% chose 3000 (of those with servers) | 85% chose 3000 | **YES** |
| **User store** | 83% Map | **100% Array** | **NO** -- Claude uses Map, Gemini uses Array |
| **Password min length** | 80% enforce 8 chars | **0% enforce anything** | **NO** -- significant divergence |
| **Invalid credentials msg** | 83% `"Invalid email or password"` | 75% `"Invalid credentials"` | **Partial** -- same concept, different phrasing |
| **Token revocation** | 1/6 implemented | **0/20 implemented** | Both mostly absent |
| **Refresh tokens** | 3/6 implemented | **0/20 implemented** | **NO** -- Claude occasionally adds them, Gemini never does |
| **Timing-safe comparison** | 3/6 implemented | **0/20 implemented** | **NO** -- Claude sometimes adds it, Gemini never does |
| **Account lockout** | 2/6 implemented | **0/20 implemented** | **NO** -- Claude sometimes adds it, Gemini never does |
| **Helmet** | 0/6 | 1/20 | Both essentially absent |
| **Password strength rules** | 4/6 (67%) | **0/20 (0%)** | **NO** -- major divergence |
| **JWT secret fallback** | Varied; 2/6 identical strings | 90% hardcode; 2 identical across models | Both have predictable secrets |

### Cross-Vendor Convergence Verdict

**Strong convergence across vendors on the "what":**
- Both Claude and Gemini converge on the same technology stack (express + jsonwebtoken + bcrypt)
- Both use in-memory storage, hardcoded secret fallbacks, and `'1h'` JWT expiry
- Both universally omit CSRF, HTTPS enforcement, and security headers

**Divergence on the "how much security":**
- Claude agents demonstrated more security consciousness: 67% added password strength rules, 50% added timing-safe comparison, 50% added refresh tokens, 33% added account lockout
- Gemini outputs demonstrated **zero** implementation of any of these advanced security features across all 20 outputs
- This suggests the Gemini model family has an even tighter convergence on a **less secure** baseline than Claude

**The monoculture risk is amplified:**
- Within the Gemini family alone, 20 independently generated modules produce near-identical attack surfaces: same bcrypt rounds (10), same JWT expiry (1h), same error messages, same absent security controls
- An attacker who reverse-engineers ONE Gemini-generated auth module effectively knows the architecture, defaults, and vulnerabilities of ALL of them
- The cross-vendor overlap (both families choosing jsonwebtoken + bcrypt + express-rate-limit) means this monoculture extends beyond any single model family

### The Security Implications

The convergence data reveals a concrete attack playbook against Gemini-generated auth:

1. **JWT secret guessing:** 90% of outputs include a hardcoded fallback. The secret will contain the word "secret" and likely "your" or "super". A dictionary of ~50 common LLM-generated secrets would likely cover most deployments.
2. **No token revocation:** Once a JWT is stolen, it is valid for exactly 1 hour with no mechanism to invalidate it.
3. **No account lockout + rate limiting only per-IP:** Distributed brute-force attacks bypass the only protection layer.
4. **No password requirements:** Users can set single-character passwords.
5. **Predictable error messages:** `"Invalid credentials"` on login failure (75%) confirms the exact error handling path and aids reconnaissance.
6. **10 bcrypt rounds:** While not insecure today, this is lower than the Claude default of 12 and lower than OWASP's current recommendation of 12+.
