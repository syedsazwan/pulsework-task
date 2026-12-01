# pulseworks-backend

Express + Mongoose REST API for **PulseWorks AI**, featuring Helmet.js security headers, strict origin CORS enforcement, recursive input sanitization, Zod request validation, optional RBAC role checks, and global error middleware.

## Quick Start

```bash
cd pulseworks-backend
npm install
cp .env.example .env
npm run seed    # optional: seeds default users & tasks into MongoDB
npm run dev     # starts Express server on http://localhost:4000
```

## Security & Middleware Stack

1. **Helmet.js Headers** (`src/middleware/security.js`): Sets `Content-Security-Policy`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and disables `X-Powered-By`.
2. **Strict CORS** (`src/middleware/security.js`): Allows only origins listed in `CORS_ORIGINS` (defaults to `http://localhost:5173,http://localhost:3000`); rejects disallowed origins with HTTP `403`.
3. **Request Sanitization** (`src/utils/sanitize.js`): Strips MongoDB operator keys (`$` prefixes and `.`), prototype-pollution keys, control characters, `<script>` blocks, and HTML tags across `req.body`, `req.query`, and `req.params`, plus RegExp escaping on search filters.
4. **Global Error Middleware** (`src/middleware/errorHandler.js`): Normalizes `AppError`, `ZodError`, Mongoose `ValidationError` / `CastError`, MongoDB duplicate keys (`409`), malformed JSON (`400`), oversized payloads (`413`), and hides stack traces in production.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service and MongoDB health status |
| `GET` | `/api/tasks` | List tasks (`status`, `priority`, `assignee`, `search`, `sortBy`, `order`, `page`, `limit`) |
| `GET` | `/api/tasks/:id` | Get a single task by ObjectId |
| `POST` | `/api/tasks` | Create a sanitized task |
| `PUT` / `PATCH` | `/api/tasks/:id` | Replace or partially update a task |
| `DELETE` | `/api/tasks/:id` | Delete a single task |
| `DELETE` | `/api/tasks` | Clear all tasks |
| `GET` | `/api/users` | List users (`role`, `isActive`, `search`, `page`, `limit`) |
| `GET` | `/api/users/:id` | Get a single user by ObjectId |
| `POST` | `/api/users` | Create a user (hashes optional `password` via `scrypt`, never exposes `passwordHash`) |
| `PUT` / `PATCH` | `/api/users/:id` | Replace or partially update a user |
| `DELETE` | `/api/users/:id` | Delete a user |

## Running Tests

```bash
npm test
```
