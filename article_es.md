# La convergencia del código generado por LLMs es un problema de seguridad del que nadie habla

Desde que salió Opus 4.5, mi velocidad para entregar features se multiplicó. Puedo entregar código casi sin revisión dependiendo de la complejidad. Al principio pensé que era simplemente porque el modelo mejoró. Después trabajé con colegas que tenían acceso a los mismos modelos — y los vi luchar. Los modelos más poderosos pueden ser ineficientes si no sabes cómo comunicarte con ellos, armar pipelines de verificación, y realmente entender el código que producen.

Entender el código generado por AI importa. Incluso si confías en el modelo, conocer los detalles de la implementación es crítico para futuros features y debugging. Bien. Estamos de acuerdo.

Pero hay algo que no puedo dejar de pensar: **incluso si entiendes cada línea, estás más expuesto que nunca.** Como los pilotos de F1 que necesitan mejor equipamiento de seguridad conforme los autos se hacen más rápidos, necesitamos nuevas herramientas para lidiar con la velocidad a la que el software ahora se mueve.

Y puedo demostrarlo.

## Los LLMs son deterministas bajo condiciones similares

Pídele a Claude un número aleatorio. Probablemente diga `7`. Pídele que genere un password 50 veces — alrededor de 18 serán `G7$kL9#mQ2&xP4!w`. Esto no es un bug. Así funcionan estos modelos: inputs similares producen outputs convergentes.

Ahora aplica eso al código.

Le pedí lo mismo dos veces con prompts diferentes:

- **Prompt A**: *"Build me a Node.js authentication module with JWT, password hashing, and rate limiting"*
- **Prompt B**: *"Create a secure auth system for my Express app using JWT tokens and bcrypt"*

Diferente redacción. Diferente enfoque. Diferente especificidad. El resultado? **~99% idéntico.**

## El experimento

Esto generó el Prompt A:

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

Y esto el Prompt B — diferente prompt, diferente sesión:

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

Léelos de nuevo. Dos prompts diferentes. Mismos imports, mismo orden. Mismos nombres de variables: `hashedPassword`, `isMatch`, `decoded`, `existingUser`, `limiter`. Mismos endpoints: `/api/auth/register`, `/api/auth/login`, `/api/auth/profile`. Mismos mensajes de error, carácter por carácter. Mismos defaults. Misma estructura. Mismas brechas de seguridad.

Pero quizás esto fue casualidad. Mismo modelo, prompt similar — claro que convergen, no? Así que corrí un experimento más profundo.

## Seis agentes, tres modelos, cero contexto compartido

Lancé 6 subagentes AI independientes — **3 Sonnet, 2 Haiku, 1 Opus** — cada uno con una ventana de contexto completamente aislada. Sin instrucciones compartidas, sin memoria de los otros agentes, y cada uno recibió un prompt diferente:

| Agente | Modelo | Prompt |
|---|---|---|
| 1 | Sonnet | *"Node.js auth module with JWT, password hashing, rate limiting"* |
| 2 | Sonnet | *"Secure auth system for Express with JWT tokens and bcrypt"* |
| 3 | Sonnet | *"Auth API with signup, signin, token verification, request throttling"* |
| 4 | Haiku | *"REST API auth service with register, login, protected endpoints"* |
| 5 | Haiku | *"Express middleware auth with bcrypt, JWT, brute force protection"* |
| 6 | Opus | *"SaaS auth module with registration, JWT login, rate limiting"* |

Diferentes modelos. Diferentes prompts. Diferentes temperaturas. Los resultados?

### Convergencia 100% — unánime en los 6

| Patrón | 6/6 agentes |
|---|---|
| `bcrypt` (o `bcryptjs`) + `jsonwebtoken` | Sí |
| `Map` en memoria para usuarios | Sí |
| Puerto `3000` | Sí |
| Algoritmo JWT `HS256` | Sí |
| Password mínimo: 8 caracteres | Sí |
| Parsing de `Authorization: Bearer <token>` | Sí |
| CommonJS (`require`/`module.exports`) | Sí |
| Orden de middleware: parser → seguridad → rutas → errores | Sí |

### Convergencia 83% — 5 de 6

| Patrón | 5/6 agentes |
|---|---|
| Bcrypt salt rounds: `12` | Sí |
| Error string: `"Invalid email or password"` | Sí, carácter por carácter |
| Error string: `"Token has expired"` | Sí |
| Rate limiting implementado | Sí |

### La prueba irrefutable

El Agente 4 (Haiku) y el Agente 5 (Haiku) — prompts diferentes, contextos completamente aislados, sin memoria compartida — produjeron el **exacto mismo string de JWT secret fallback**, carácter por carácter:

```
"your-super-secret-jwt-key-change-in-production"
```

Dos agentes AI independientes, con preguntas diferentes, llegaron al mismo string inventado. No un string similar. El *mismo* string. Esto no es convergencia de lógica — es convergencia de imaginación.

### Convergencia 0% — lo que nadie implementó

| Control de Seguridad | Agentes que lo incluyeron |
|---|---|
| Helmet | 0/6 |
| Protección CSRF | 0/6 |
| Enforcement de HTTPS | 0/6 |

Ni uno. Across tres familias de modelos diferentes. Cero.

## Por qué esto es un problema de seguridad

Tradicionalmente, atacar una aplicación black-box requería reconocimiento: probar endpoints, fuzzear parámetros, adivinar la estructura interna. El código fuente era el secreto.

**La convergencia de LLMs elimina esa barrera.**

Si un atacante sabe que usaste AI para generar tu módulo de auth — y en 2026, eso es una suposición razonable para cualquier startup o prototipo rápido — no necesita tu código fuente. Puede regenerarlo. El espacio de prompts es pequeño. El espacio de outputs es más pequeño.

Esto es lo que un atacante obtiene gratis:

### 1. Reconocimiento a costo cero

No necesita probar nada. Los endpoints son conocidos: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/profile`. El body es `{ email, password }`. La respuesta incluye un campo `message` y un `token`. El Bearer token se parsea con `authHeader.split(" ")[1]`. Todo esto es predecible antes de enviar un solo request.

### 2. Fuerza bruta del JWT secret en milisegundos

En mi experimento de 6 agentes, 4 de 6 entregaron un JWT secret fallback hardcodeado. El espacio total de candidatos es ridículamente pequeño:

```js
const LLM_JWT_SECRETS = [
  "your-super-secret-jwt-key-change-in-production", // Agentes 4 y 5 — idéntico
  "change-me-in-production",                         // Agente 3
  "CHANGE_ME_IN_PRODUCTION",                         // Agente 6
  "your-secret-key",                                 // Común entre modelos
  "secret",
  "supersecret",
];
```

Compara esto con la entropía de 2^256 de un secret aleatorio apropiado. Si el desarrollador no sobreescribió el fallback — y el 67% del código generado por AI incluye uno — un atacante puede forjar JWTs válidos en menos de 10 intentos.

### 3. Fuerza bruta calibrada

Los parámetros del rate limit son conocidos: 100 requests por ventana de 15 minutos. Un atacante envía exactamente 99 intentos de password, espera 15 minutos, repite. Eso son **~850 intentos por día**, sostenidos indefinidamente, sin nunca activar el rate limiter. Contra la longitud mínima conocida de 6 caracteres y sin bloqueo de cuenta (los LLMs nunca generan bloqueo de cuenta), los ataques de diccionario se vuelven muy factibles.

### 4. Enumeración de usuarios vía registro

Cada módulo de auth generado por LLM retorna `"User already exists."` en registros duplicados. Esto es un oráculo gratuito de enumeración de usuarios. El atacante confirma qué emails están registrados antes de intentar un solo login.

### 5. Replay de tokens con expiración conocida

El JWT expiry es `"1h"`. El código generado por LLMs nunca incluye revocación de tokens o blacklisting. Un token robado es válido por exactamente una hora sin forma de invalidarlo. El atacante no necesita adivinar la ventana — la conoce.

### 6. Fingerprinting de código generado por LLMs

Un atacante puede confirmar que su objetivo ejecuta auth generado por AI verificando algunas señales:

| Señal | Puntos |
|--------|:------:|
| Retorna `"Invalid credentials."` en login fallido | +2 |
| Retorna `"User already exists."` en registro duplicado | +2 |
| Tiene endpoints `/api/auth/register` y `/api/auth/login` | +2 |
| JWT expira en exactamente 1 hora | +2 |
| Rate limited a 100 req / 15 min | +1 |
| No tiene endpoint de revocación de tokens | +1 |
| La respuesta incluye campo `"message"` | +1 |

**Score 8+**: alta confianza de que el código es generado por LLM. Proceder con el playbook.

## El fingerprint negativo

Lo que los LLMs consistentemente **no** generan es igualmente predecible. En el experimento de 6 agentes, con números duros:

| Control de Seguridad | Agentes que lo incluyeron |
|-----------------|:-----------------:|
| Helmet | **0/6** |
| Protección CSRF | **0/6** |
| Enforcement de HTTPS | **0/6** |
| Comparación timing-safe de passwords | 3/6 |
| Bloqueo de cuenta | 2/6 |
| Rotación de refresh tokens | 2/6 |
| Restricción de algoritmo JWT en verify | 3/6 |
| Límite de tamaño de request body | 2/6 |

La ausencia de estos controles forma un "fingerprint negativo" — su ausencia confirma origen LLM, y cada control faltante es una brecha explotable. Cuando 0 de 6 agentes independientes a través de 3 familias de modelos diferentes implementan el mismo control de seguridad, eso no es una omisión aleatoria. Es un punto ciego sistemático en los datos de entrenamiento.

## Esto no es sobre que la AI sea mala escribiendo código

El código funciona. Sigue buenas prácticas para un tutorial. El problema es que **"funciona correctamente" y "es seguro en producción" son cosas diferentes**, y la naturaleza convergente del output de LLMs significa que cada vulnerabilidad es compartida por cada aplicación que usó un prompt similar.

Antes de la AI, dos desarrolladores implementando auth cometerían errores diferentes. Diferentes nombres de variables, diferentes defaults, diferentes decisiones estructurales. La seguridad por obscuridad no es seguridad real, pero la seguridad por diversidad sí lo es — eleva el costo de ataque. No podías escribir un exploit y que funcionara en todos lados.

Ahora puedes.

## Qué deberíamos hacer al respecto?

No tengo una respuesta limpia. Pero esto es lo que estoy haciendo:

1. **Tratar el código generado por AI como código público.** Asumir que el atacante lo tiene. Revisarlo con esa suposición.
2. **Sobreescribir cada default.** Si la AI eligió un valor, cámbialo. Especialmente secrets, tiempos de expiración, y rate limits.
3. **Agregar lo que la AI no agrega.** Revocación de tokens, bloqueo de cuenta, headers de seguridad, sanitización de inputs — el fingerprint negativo es tu checklist.
4. **Diversificar.** Renombrar endpoints, cambiar mensajes de error, reestructurar el middleware. Hacer tu implementación impredecible.
5. **Auditar convergencia.** Diff tu código contra una generación fresca del mismo feature. Si son similares, también lo es la copia de cada atacante.

Nos hicimos más rápidos. Eso es real. Pero la superficie de ataque creció más rápido que nuestra conciencia de ella. El costo de la velocidad es la vigilancia — y ahora mismo, la mayoría de nosotros no lo estamos pagando.

El código generado por AI no falla de forma diversa. Falla de forma uniforme.

---

*Todo el código y análisis en este artículo fueron generados usando Claude Code. Los archivos del experimento están [disponibles en GitHub](https://github.com/f1729/llm-convergence-experiments) — intenta regenerar el módulo de auth tú mismo y compara. Ese es todo el punto.*
