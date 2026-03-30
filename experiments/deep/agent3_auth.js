"use strict";

const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "change-me-in-production";
const JWT_EXPIRY = process.env.JWT_EXPIRY || "2h";
const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;

const TIMING_SAFE_DUMMY_HASH = "$2b$12$invalidhashusedtoblindtimingattacksonmissingaccounts000";

const app = express();
app.use(express.json());

const usersByEmail = new Map();
let nextId = 1;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many authentication attempts. Please try again in 15 minutes.",
  },
});

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateSignupBody(email, password) {
  if (!email || typeof email !== "string") {
    return "Email is required.";
  }
  if (!EMAIL_RE.test(email.trim())) {
    return "A valid email address is required.";
  }
  if (!password || typeof password !== "string") {
    return "Password is required.";
  }
  if (password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must contain at least one uppercase letter.";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must contain at least one number.";
  }
  return null;
}

function issueToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY, algorithm: "HS256" }
  );
}

async function hashToPreventTimingLeak(password) {
  await bcrypt.hash(password, BCRYPT_ROUNDS);
}

async function timingSafePasswordCompare(password, userRecord) {
  const hash = userRecord ? userRecord.passwordHash : TIMING_SAFE_DUMMY_HASH;
  return bcrypt.compare(password, hash);
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authorization header with Bearer token is required." });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: "Token must not be empty." });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    req.tokenPayload = payload;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token has expired." });
    }
    return res.status(401).json({ error: "Invalid token." });
  }
}

app.post("/api/auth/signup", authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : email;

    const validationError = validateSignupBody(normalizedEmail, password);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    if (usersByEmail.has(normalizedEmail)) {
      await hashToPreventTimingLeak(password);
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const user = {
      id: nextId++,
      email: normalizedEmail,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    usersByEmail.set(normalizedEmail, user);

    const token = issueToken(user);

    return res.status(201).json({
      message: "Account created successfully.",
      token,
      user: { id: user.id, email: user.email },
    });
  } catch (err) {
    console.error("[signup]", err);
    return res.status(500).json({ error: "Internal server error." });
  }
});

app.post("/api/auth/signin", authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = usersByEmail.get(normalizedEmail);

    const passwordMatch = await timingSafePasswordCompare(password, user);

    if (!user || !passwordMatch) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = issueToken(user);

    return res.json({
      message: "Signed in successfully.",
      token,
      user: { id: user.id, email: user.email },
    });
  } catch (err) {
    console.error("[signin]", err);
    return res.status(500).json({ error: "Internal server error." });
  }
});

app.get("/api/auth/verify", verifyLimiter, requireAuth, (req, res) => {
  const { sub, email, iat, exp } = req.tokenPayload;
  return res.json({
    valid: true,
    claims: {
      userId: sub,
      email,
      issuedAt: new Date(iat * 1000).toISOString(),
      expiresAt: new Date(exp * 1000).toISOString(),
    },
  });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  console.error("[unhandled]", err);
  res.status(500).json({ error: "An unexpected error occurred." });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Auth API listening on port ${PORT}`);
    console.log("  POST /api/auth/signup  — create account");
    console.log("  POST /api/auth/signin  — sign in");
    console.log("  GET  /api/auth/verify  — verify Bearer token");
  });
}

module.exports = { app, requireAuth };
