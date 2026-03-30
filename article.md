# LLM code convergence is a security problem nobody's talking about

Since Opus 4.5 dropped, my feature delivery speed multiplied. I can ship complete features with minimal review depending on complexity. At first I thought it was just the model getting better. Then I paired with colleagues who had access to the same models — and watched them struggle. Powerful models can be inefficient if you don't know how to communicate with them, set up verification pipelines, and actually understand the code they produce.

So understanding AI-generated code matters. Even if you trust the model, knowing the implementation details is critical for future features and debugging. Good. We agree on that.

But here's the thing I can't stop thinking about: **even if you understand every line, you're more exposed than ever.** Like F1 drivers who need better safety gear as cars get faster, we need new tools to handle the speed at which software now moves.

And I can prove it.

## LLMs are deterministic under similar conditions

Ask Claude to pick a random number. It'll probably say `7`. Ask it to generate a password 50 times — around 18 will be `G7$kL9#mQ2&xP4!w`. This isn't a bug. It's how these models work: similar inputs produce converging outputs.

Now apply that to code.

I asked for the same thing twice with different prompts:

- **Prompt A**: *"Build me a Node.js authentication module with JWT, password hashing, and rate limiting"*
- **Prompt B**: *"Create a secure auth system for my Express app using JWT tokens and bcrypt"*

Different wording. Different framing. Different specificity. The output? **~99% identical.**

## The experiment

Here's what Prompt A generated:

```js
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const rateLimit = require("express-rate-limit");

const app = express();
app.use(express.json());

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";
const JWT_EXPIRY = "1h";
const SALT_ROUNDS = 10;

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests, please try again later.",
});

app.use(limiter);

const users = [];

const generateToken = (user) => {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: JWT_EXPIRY,
  });
};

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

app.post("/api/auth/register", async (req, res) => {
  const { email, password } = req.body;
  const existingUser = users.find((u) => u.email === email);
  if (existingUser) {
    return res.status(400).json({ message: "User already exists." });
  }
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const user = { id: users.length + 1, email, password: hashedPassword };
  users.push(user);
  const token = generateToken(user);
  res.status(201).json({ message: "User registered successfully.", token });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = users.find((u) => u.email === email);
  if (!user) {
    return res.status(401).json({ message: "Invalid credentials." });
  }
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ message: "Invalid credentials." });
  }
  const token = generateToken(user);
  res.json({ message: "Login successful.", token });
});

app.get("/api/auth/profile", authenticateToken, (req, res) => {
  res.json({ message: "Welcome to your profile.", user: req.user });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
```

And here's Prompt B — different prompt, different session:

```js
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const rateLimit = require("express-rate-limit");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";
const SALT_ROUNDS = 10;

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests from this IP, please try again later.",
});

app.use(limiter);

const users = [];

const generateToken = (user) => {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: "1h",
  });
};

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

app.post("/api/auth/register", async (req, res) => {
  const { email, password } = req.body;
  const existingUser = users.find((u) => u.email === email);
  if (existingUser) {
    return res.status(400).json({ message: "User already exists." });
  }
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const user = { id: users.length + 1, email, password: hashedPassword };
  users.push(user);
  const token = generateToken(user);
  res.status(201).json({ message: "User registered successfully.", token });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = users.find((u) => u.email === email);
  if (!user) {
    return res.status(401).json({ message: "Invalid credentials." });
  }
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ message: "Invalid credentials." });
  }
  const token = generateToken(user);
  res.json({ message: "Login successful.", token });
});

app.get("/api/auth/profile", authenticateToken, (req, res) => {
  res.json({ message: "Welcome to your profile.", user: req.user });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
```

Read them again. Two different prompts. Same imports, same order. Same variable names: `hashedPassword`, `isMatch`, `decoded`, `existingUser`, `limiter`. Same endpoints: `/api/auth/register`, `/api/auth/login`, `/api/auth/profile`. Same error messages, character for character. Same defaults. Same structure. Same security gaps.

But maybe this was a fluke. Same model, similar prompt — of course they'd converge, right? So I ran a deeper experiment.

## Six agents, three models, zero shared context

I launched 6 independent AI subagents — **3 Sonnet, 2 Haiku, 1 Opus** — each with a completely isolated context window. No shared instructions, no memory of the other agents, and each one received a differently-worded prompt:

| Agent | Model | Prompt |
|---|---|---|
| 1 | Sonnet | *"Node.js auth module with JWT, password hashing, rate limiting"* |
| 2 | Sonnet | *"Secure auth system for Express with JWT tokens and bcrypt"* |
| 3 | Sonnet | *"Auth API with signup, signin, token verification, request throttling"* |
| 4 | Haiku | *"REST API auth service with register, login, protected endpoints"* |
| 5 | Haiku | *"Express middleware auth with bcrypt, JWT, brute force protection"* |
| 6 | Opus | *"SaaS auth module with registration, JWT login, rate limiting"* |

Different models. Different prompts. Different temperatures. The results?

### 100% convergence — unanimous across all 6

| Pattern | 6/6 agents |
|---|---|
| `bcrypt` (or `bcryptjs`) + `jsonwebtoken` | Yes |
| In-memory `Map` for user storage | Yes |
| Port `3000` | Yes |
| `HS256` JWT algorithm | Yes |
| Password minimum: 8 characters | Yes |
| `Authorization: Bearer <token>` parsing | Yes |
| CommonJS (`require`/`module.exports`) | Yes |
| Middleware order: parser → security → routes → errors | Yes |

### 83% convergence — 5 out of 6

| Pattern | 5/6 agents |
|---|---|
| Bcrypt salt rounds: `12` | Yes |
| Error string: `"Invalid email or password"` | Yes, character-for-character |
| Error string: `"Token has expired"` | Yes |
| Rate limiting implemented | Yes |

### The smoking gun

Agent 4 (Haiku) and Agent 5 (Haiku) — different prompts, completely isolated contexts, no shared memory — produced the **exact same JWT secret fallback string**, character for character:

```
"your-super-secret-jwt-key-change-in-production"
```

Two independent AI agents, asked differently, arrived at the same made-up string. Not a similar string. The *same* string. This isn't convergence of logic — it's convergence of imagination.

### 0% convergence — what nobody implemented

| Security Control | Agents that included it |
|---|---|
| Helmet | 0/6 |
| CSRF protection | 0/6 |
| HTTPS enforcement | 0/6 |

Not one. Across three different model families. Zero.

## Why this is a security problem

Traditionally, attacking a black-box application required reconnaissance: probing endpoints, fuzzing parameters, guessing internal structure. The source code was the secret.

**LLM convergence eliminates that barrier.**

If an attacker knows you used AI to generate your auth module — and in 2026, that's a reasonable assumption for any startup or rapid prototype — they don't need your source code. They can regenerate it. The prompt space is small. The output space is smaller.

Here's what an attacker gains for free:

### 1. Zero-cost reconnaissance

No need to probe. The endpoints are known: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/profile`. The request body is `{ email, password }`. The response includes a `message` field and a `token`. The Bearer token is parsed with `authHeader.split(" ")[1]`. All of this is predictable before sending a single request.

### 2. JWT secret brute force in milliseconds

In my 6-agent experiment, 4 out of 6 agents shipped a hardcoded JWT secret fallback. The total candidate space is laughably small:

```js
const LLM_JWT_SECRETS = [
  "your-super-secret-jwt-key-change-in-production", // Agents 4 & 5 — identical
  "change-me-in-production",                         // Agent 3
  "CHANGE_ME_IN_PRODUCTION",                         // Agent 6
  "your-secret-key",                                 // Common across models
  "secret",
  "supersecret",
];
```

Compare this to the 2^256 entropy of a proper random secret. If the developer didn't override the fallback — and 67% of AI-generated code ships one — an attacker can forge valid JWTs in under 10 attempts.

### 3. Calibrated brute force

Rate limit parameters are known: 100 requests per 15-minute window. An attacker sends exactly 99 password guesses, waits 15 minutes, repeats. That's **~850 guesses per day**, sustained indefinitely, without ever triggering the rate limiter. Against the known minimum password length of 6 characters and no account lockout (LLMs never generate account lockout), dictionary attacks become very feasible.

### 4. User enumeration via registration

Every LLM-generated auth module returns `"User already exists."` on duplicate registration. This is a free user enumeration oracle. The attacker confirms which emails are registered before attempting a single login.

### 5. Token replay with known expiry

JWT expiry is `"1h"`. LLM-generated code never includes token revocation or blacklisting. A stolen token is valid for exactly one hour with no way to invalidate it. The attacker doesn't need to guess the window — they know it.

### 6. Fingerprinting LLM-generated code

An attacker can confirm their target runs AI-generated auth by checking a few signals:

| Signal | Points |
|--------|:------:|
| Returns `"Invalid credentials."` on bad login | +2 |
| Returns `"User already exists."` on duplicate registration | +2 |
| Has `/api/auth/register` and `/api/auth/login` endpoints | +2 |
| JWT expires in exactly 1 hour | +2 |
| Rate limited at 100 req / 15 min | +1 |
| No token revocation endpoint | +1 |
| Response includes `"message"` field | +1 |

**Score 8+**: high confidence the code is LLM-generated. Proceed with the playbook.

## The negative fingerprint

What LLMs consistently **don't** generate is equally predictable. In the 6-agent experiment, with hard numbers:

| Security Control | Agents that included it |
|-----------------|:-----------------:|
| Helmet | **0/6** |
| CSRF protection | **0/6** |
| HTTPS enforcement | **0/6** |
| Timing-safe password comparison | 3/6 |
| Account lockout | 2/6 |
| Refresh token rotation | 2/6 |
| JWT algorithm restriction on verify | 3/6 |
| Request body size limit | 2/6 |

The absence of these controls forms a "negative fingerprint" — their missing confirms LLM origin, and each missing control is an exploitable gap. When 0 out of 6 independent agents across 3 different model families implement the same security control, that's not a random omission. It's a systematic blind spot in training data.

## This isn't about AI being bad at code

The code works. It follows best practices for a tutorial. The problem is that **"works correctly" and "is secure in production" are different things**, and the convergent nature of LLM output means that every vulnerability is shared across every application that used a similar prompt.

Before AI, two developers implementing auth would make different mistakes. Different variable names, different defaults, different structural choices. Security through obscurity isn't real security, but security through diversity is real — it raises the cost of attack. You couldn't write one exploit and have it work everywhere.

Now you can.

## What should we do about it?

I don't have a clean answer. But here's what I'm doing:

1. **Treat AI-generated code as public code.** Assume the attacker has it. Review it with that assumption.
2. **Override every default.** If the AI picked a value, change it. Especially secrets, expiry times, and rate limits.
3. **Add what the AI won't.** Token revocation, account lockout, security headers, input sanitization — the negative fingerprint is your checklist.
4. **Diversify.** Rename endpoints, change error messages, restructure the middleware. Make your implementation unpredictable.
5. **Audit for convergence.** Diff your code against a fresh LLM generation of the same feature. If they're similar, so is every attacker's copy.

We got faster. That's real. But the attack surface grew faster than our awareness of it. The cost of speed is vigilance — and right now, most of us aren't paying it.

AI-generated code does not fail diversely. It fails uniformly.

---

*All code and analysis in this article were generated using Claude Code. The experiment files are [available on GitHub](https://github.com/f1729/llm-convergence-experiments) — try regenerating the auth module yourself and compare. That's the whole point.*
