# Reading List App

This is my multi-user Reading List web application for Lab 11. I built it step by step from an empty folder to learn how backend middleware order, password hashing, JWT authentication, and role/owner authorization work together with a React frontend.

## Setup and Running

The project has three parts:
- MongoDB running in Docker on port `27017` (`compose.yaml`)
- Node.js + Express 5 + Mongoose backend in `server/` on port `3001`
- React + Vite frontend in `client/` on port `5173`

### Environment Variables

Copy `.env.example` to `.env` in both `server/` and `client/` before starting the app. Never commit `.env` files or `node_modules`.

In `server/.env`:
- `PORT`: Port for the Express server (default `3001`).
- `MONGODB_URI`: MongoDB connection string (`mongodb://127.0.0.1:27017/reading_list`).
- `CLIENT_ORIGIN`: Allowed origin URL for CORS (`http://localhost:5173`).
- `JWT_SECRET`: Random secret key used to sign and verify JWTs (at least 32 characters; if it is missing or shorter than 32 characters, the server prints an error and exits with code `1` before listening). I generated mine using Node's built-in `node:crypto` module:
  ```bash
  node -e "import('node:crypto').then(c => console.log(c.randomBytes(32).toString('hex')))"
  ```
- `JWT_EXPIRES_IN`: Token lifetime (default `1h`).
- `SEED_PASSWORD`: Password hashed for the sample accounts created by `seed.js`.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: Credentials for the single administrator account created or replaced by `seed-admin.js`.

In `client/.env`:
- `VITE_API_URL`: Backend API URL (`http://localhost:3001`).

### 1. Start MongoDB

From the project root:

```bash
docker compose up -d
```

### 2. Run the Server

The server scripts load environment variables using Node's built-in `--env-file=.env` flag instead of the `dotenv` package:

```bash
cd server
npm install
npm start
```

For development with automatic reload on file changes:

```bash
cd server
npm run dev
```

### 3. Seed Sample Data and Admin Account

To clear `books`, `authors`, and `users` and insert sample records (2 normal users, 1 admin, 5 authors, and 9 books across 4 genres):

```bash
cd server
npm run seed
```

To create or replace the single administrator account:

```bash
cd server
npm run seed-admin
```

### 4. Run the Client

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## File Organization

- `compose.yaml`: Runs the `mongo:8` container on port `27017` with a persistent `mongo-data` volume.
- `.gitignore`: Ignores `node_modules/`, `.env` files, `client/dist/`, logs, and OS temporary files.
- `server/models/transform.js`: Shared `toJSON` transform that maps `_id` to `id` and removes `_id`, `__v`, and `passwordHash`.
- `server/models/User.js`: User schema (`email`, `passwordHash` with `select: false`, `role` defaulting to `'user'`, timestamps). Plain passwords are never stored.
- `server/models/Author.js`: Author schema (`name`, `country`, `birthYear`, `bio`, timestamps).
- `server/models/Book.js`: Book schema with required `owner` reference to `User`, `author` reference to `Author`, and a compound unique index on `{ owner: 1, title: 1, author: 1 }` so two users can add the same book while one user cannot add duplicates.
- `server/middleware/auth.js`: `requireAuth` (verifies `HS256` Bearer token, checks `sub`, loads user, passes DB errors to `next(err)`, and sets `WWW-Authenticate: Bearer` on `401`) and `requireRole(...roles)` (returns `403` if role is not allowed).
- `server/server.js`: Startup `JWT_SECRET` check, deliberate middleware pipeline, auth routes, protected book/author/stats routes, `/api` `404` fallback, and 4-parameter error handler.
- `server/seed.js`: Empties collections and inserts seeded users, authors, and books using `SEED_PASSWORD` and `bcrypt` (cost `12`).
- `server/seed-admin.js`: Creates or replaces a single admin user from `ADMIN_EMAIL` and `ADMIN_PASSWORD`, exiting with code `1` if `ADMIN_PASSWORD` is missing or invalid.
- `server/.env.example` and `client/.env.example`: Placeholder environment variable files.
- `client/src/api/request.js`: Shared Fetch wrapper that targets `VITE_API_URL`, attaches `Authorization: Bearer <token>`, and triggers the registered unauthorized handler if `401` is returned while a token was sent.
- `client/src/api/auth.js`, `client/src/api/books.js`, `client/src/api/authors.js`: Dedicated API functions so React components never call `fetch` directly.
- `client/src/AuthContext.jsx`: Provides `user`, `token`, `login`, `register`, and `logout`; keeps `{ token, user }` in `localStorage`, sets the token synchronously before the first request on reload, and verifies the stored session with `GET /api/me` on load.
- `client/src/ProtectedRoute.jsx`: Redirects visitors without a session to `/login` and sends them back to their original route after login.
- `client/src/pages/LoginPage.jsx`: Sign in and registration screen with loading state, server error display, and redirect back to the full requested path (including query string) after login.
- `client/src/pages/BooksPage.jsx`: Main reading list page with stats, filters (including a genre dropdown built from the user's stats), book CRUD, and author management.
- `client/src/components/`: `Header.jsx`, `StatsBar.jsx`, `BookForm.jsx`, `BookList.jsx` (with inline delete confirmation), and `AuthorsSection.jsx` (shows `Edit`/`Delete` author buttons with inline delete confirmation only for `admin` and displays server error messages such as `403` or `409`).
- `client/src/App.jsx`, `client/src/main.jsx`, `client/src/index.css`: Router setup, React entry point, and plain CSS styles.

## Middleware Order

1. `requestLogger`: Logs HTTP method, URL, status code, and duration when the response finishes, without ever logging request bodies or the `Authorization` header.
2. `cors`: Registered before `requireAuth` so browser `OPTIONS` preflight requests (which never carry a token) receive CORS headers instead of getting blocked with `401`.
3. `express.json()`: Parses JSON request bodies before route handlers run (invalid JSON triggers the error handler as `400`).
4. Public auth routes (`POST /api/auth/register`, `POST /api/auth/login`): Registered before `requireAuth` prefixes so new and returning users can register and sign in without a token.
5. `GET /api/me` with `requireAuth` and prefix middleware (`app.use('/api/authors', requireAuth)`, `app.use('/api/books', requireAuth)`, `app.use('/api/stats', requireAuth)`): Protects every route under those prefixes automatically and attaches `req.user`.
6. `validateId`: Runs on routes with `:id` to reject malformed ObjectIds with `400` before touching the database.
7. `requireRole('admin')`: Placed after `requireAuth` on `PATCH /api/authors/:id` and `DELETE /api/authors/:id` so only admins can edit or delete authors (`403` for normal users).
8. Unknown `/api` fallback: Returns JSON `404` for any unmatched `/api/...` request.
9. Four-parameter error handler `(err, _req, res, _next)`: Maps invalid JSON (`400`), Mongoose `ValidationError` (`400`), duplicate key `11000` (`409`), `CastError` (`400`), and unexpected/database errors (`500`, including DB errors during auth user lookup) to clean JSON responses.

## Testing Evidence

### 1. `curl --include` Outputs

1. Register (`201`, no `passwordHash` in response):

```text
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 155
ETag: W/"9b-Ds7cRjjo6Km8QZyKEWY+7Ui3vg4"
Date: Mon, 07 Dec 2026 19:27:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"newuser@example.com","role":"user","createdAt":"2026-12-07T19:27:43.100Z","updatedAt":"2026-12-07T19:27:43.100Z","id":"6b1708af3ef4508a951e3870"}
```

2. Register with extra `"role": "admin"` in the request body (server ignores `role` and still creates a normal `user`):

```text
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 154
ETag: W/"9a-JCBhTWxlH6A1Uw22IqSmsroG6U8"
Date: Mon, 07 Dec 2026 19:27:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"sneaky@example.com","role":"user","createdAt":"2026-12-07T19:27:43.375Z","updatedAt":"2026-12-07T19:27:43.375Z","id":"6b1708af3ef4508a951e3871"}
```

3. Register with duplicate email (`409` from MongoDB unique index error code `11000`):

```text
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 39
ETag: W/"27-Nu42EHCma67NuR3q8UmQ1ieWUJ4"
Date: Mon, 07 Dec 2026 19:27:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Email is already registered"}
```

4. Register validation failures (`400` for invalid email, too-short password, and password over 72 UTF-8 bytes):

Invalid email:

```text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 48
ETag: W/"30-6WwzUxd080djBN5MlFd18cZNwNE"
Date: Mon, 07 Dec 2026 19:27:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Please provide a valid email address"}
```

Too-short password:

```text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-me1Tk1DgPZKZy9VVTdOp3OSocwM"
Date: Mon, 07 Dec 2026 19:27:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Password must be at least 8 characters long"}
```

Over 72-byte password:

```text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 50
ETag: W/"32-fa7ouR2Yw/07Oj7IASMEFWHZlzw"
Date: Mon, 07 Dec 2026 19:27:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Password must be at most 72 bytes long"}
```

5. Login (`200` with `token` and `user`, using `ALICE@example.com` to confirm case-insensitive email matching):

```text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 364
ETag: W/"16c-YzvubsTS4sCn8WThuEA8OwJ1xm8"
Date: Mon, 07 Dec 2026 19:27:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjE3MDdiMjAyNWNhMzg2ZWIxMzY1ZWEiLCJyb2xlIjoidXNlciIsImlhdCI6MTc5NjY3MTY2NCwiZXhwIjoxNzk2Njc1MjY0fQ.HP0LrWU5EbKbllU1mKfS0WpdFyTZcKpt3sjmBD8TLW0","user":{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T19:23:30.939Z","updatedAt":"2026-12-07T19:23:30.939Z","id":"6b1707b2025ca386eb1365ea"}}
```

6. Login with wrong password (`401` with `WWW-Authenticate: Bearer`):

```text
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 19:27:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

7. Login with unknown email (`401` with `WWW-Authenticate: Bearer`, exact same status, header, and message as wrong password):

```text
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 19:27:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

8. `GET /api/me` with valid token (`200`):

```text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-tA7657gK+Vh84kFatsygg8vRRMk"
Date: Mon, 07 Dec 2026 19:27:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T19:23:30.939Z","updatedAt":"2026-12-07T19:23:30.939Z","id":"6b1707b2025ca386eb1365ea"}
```

9. `GET /api/me` without token (`401`):

```text
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 19:27:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

10. `GET /api/me` with tampered token (`401`):

To produce the tampered token, I took Alice's real JWT from login, decoded its Base64URL payload (second segment), changed `"role"` from `"user"` to `"admin"`, re-encoded that payload back to Base64URL, and kept the original signature unchanged. When I checked it with Node, `jwt.decode` still showed `"role": "admin"`, while `jwt.verify` rejected it with `JsonWebTokenError - invalid signature`, and the API returned `401`:

```text
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 19:27:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

```text
jwt.decode: {"sub":"6b1707b2025ca386eb1365ea","role":"admin","iat":1796671664,"exp":1796675264}
jwt.verify error: JsonWebTokenError - invalid signature
```

11. `GET /api/me` with expired token (`401`):

To produce an expired token without waiting an hour, I used a small Node command with `jsonwebtoken` and `JWT_SECRET` from `.env` to sign a token for Alice with `expiresIn: '1s'`, waited 2 seconds, and sent it to `GET /api/me`:

```text
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 19:27:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

12. Book owned by another user (`404` when Bob requests one of Alice's book IDs):

```text
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 19:27:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

13. Book created while sending `"owner"` in the request body (Alice `6b1707b2025ca386eb1365ea` sent `"owner": "6b1707b2025ca386eb1365eb"` which is Bob's ID, and the server ignored it and stored Alice's authenticated user ID):

```text
aliceId=6b1707b2025ca386eb1365ea | bobId=6b1707b2025ca386eb1365eb
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 529
ETag: W/"211-Fy7uvMlyx8L3mRaQ/VndwYoMygA"
Date: Mon, 07 Dec 2026 19:27:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"The Dispossessed","author":{"name":"Ursula K. Le Guin","country":"USA","birthYear":1929,"bio":"American author known for Earthsea and Hainish Cycle novels.","createdAt":"2026-12-07T19:23:30.948Z","updatedAt":"2026-12-07T19:23:30.948Z","id":"6b1707b2025ca386eb1365ed"},"owner":"6b1707b2025ca386eb1365ea","genre":"Science Fiction","status":"want-to-read","rating":null,"pages":null,"tags":["utopia"],"notes":"","createdAt":"2026-12-07T19:27:48.090Z","updatedAt":"2026-12-07T19:27:48.090Z","id":"6b1708b43ef4508a951e3873"}
```

14. Normal user deleting an author (`403`) vs admin deleting an author (`409` when books exist, `204` when no books exist):

Normal user Alice attempting `DELETE /api/authors/:id` (`403`):

```text
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 47
ETag: W/"2f-Ie/d1BAZp7sDtV+/veRU8FT6f6g"
Date: Mon, 07 Dec 2026 19:27:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Forbidden: insufficient permissions"}
```

Admin attempting to delete Ursula K. Le Guin, who still has books in the database (`409` conflict):

```text
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 52
ETag: W/"34-wFkiFMxrDyZaGPNz+JYMpMzqPLQ"
Date: Mon, 07 Dec 2026 19:27:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete author who still has books"}
```

Admin deleting Kazuo Ishiguro, who has no books (`204` success):

```text
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Date: Mon, 07 Dec 2026 19:27:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

15. `GET /api/stats` for two different users (Alice has 6 books after creating `The Dispossessed`, while Bob has 4 books):

Alice:

```text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 193
ETag: W/"c1-SlqEx2B3CbjUNw1TpDGadS+BTNI"
Date: Mon, 07 Dec 2026 19:27:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"totalBooks":6,"byStatus":{"want-to-read":2,"reading":1,"finished":3},"byGenre":{"Short Stories":1,"Fantasy":1,"Science Fiction":3,"Speculative Fiction":1},"ratedBooks":3,"averageRating":4.67}
```

Bob:

```text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 192
ETag: W/"c0-Hc9MKAHn0l7TQHPE/j1JrzK7C50"
Date: Mon, 07 Dec 2026 19:27:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"totalBooks":4,"byStatus":{"want-to-read":1,"reading":1,"finished":2},"byGenre":{"Short Stories":1,"Fantasy":1,"Science Fiction":1,"Speculative Fiction":1},"ratedBooks":2,"averageRating":4.5}
```

### 2. `mongosh` Outputs Inside the Container

`db.users.findOne()`:

```text
{
  _id: ObjectId('6b1707b2025ca386eb1365ea'),
  email: 'alice@example.com',
  passwordHash: '$2b$12$ZvYDCKI99jfMl2Et6Ml5y..hXruLjrjtzXR/Zevn5V/5eEr4vSVD.',
  role: 'user',
  createdAt: ISODate('2026-12-07T19:23:30.939Z'),
  updatedAt: ISODate('2026-12-07T19:23:30.939Z'),
  __v: 0
}
```

In MongoDB, the user document stores `_id`, `email`, `passwordHash` (a `$2b$12$` bcrypt hash), `role`, `createdAt`, `updatedAt`, and `__v`. There is no plain `password` field saved anywhere in the database, and the API never returns `passwordHash` because it has `select: false` and is removed in `toJSON`.

`db.books.findOne()`:

```text
{
  _id: ObjectId('6b1707b2025ca386eb1365f6'),
  title: 'Stories of Your Life and Others',
  author: ObjectId('6b1707b2025ca386eb1365f0'),
  owner: ObjectId('6b1707b2025ca386eb1365ea'),
  genre: 'Short Stories',
  status: 'finished',
  rating: 5,
  pages: 281,
  tags: [
    'linguistics'
  ],
  notes: 'Thought-provoking collection.',
  createdAt: ISODate('2026-12-07T19:23:30.961Z'),
  updatedAt: ISODate('2026-12-07T19:23:30.961Z'),
  __v: 0
}
```

Both `author` and `owner` are stored as MongoDB `ObjectId` references pointing to the `authors` and `users` collections. Every book query on the server filters by `owner: req.user._id`, so each user only reads and modifies their own books.

### 3. Browser Network Tab: `OPTIONS` Preflight

When the React client on `http://localhost:5173` makes a cross-origin request to `http://localhost:3001/api/books` with the `Authorization: Bearer <token>` header, the browser first sends an automatic `OPTIONS` preflight request without any `Authorization` header. In the Network tab (and verified with `curl --include -X OPTIONS`), the preflight request includes `Origin: http://localhost:5173`, `Access-Control-Request-Method: GET`, and `Access-Control-Request-Headers: authorization`. Because `cors` runs before `requireAuth`, the server responds with `204 No Content` and the headers that allow the real request:

```text
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS
Access-Control-Allow-Headers: Content-Type,Authorization
Content-Length: 0
Date: Mon, 07 Dec 2026 19:27:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

## Reasoning Questions

1. **Order (`cors` after `requireAuth`):** If `cors` is placed after `requireAuth`, the browser's `OPTIONS` preflight request (which carries no `Authorization` header) reaches `requireAuth` first and fails with `401` and no CORS headers. In the browser Network tab and console, the real `GET` or `POST` request never even runs because the browser blocks it after the failed preflight. Placing `cors` before `requireAuth` lets preflight requests succeed cleanly.
2. **Hashing (`bcrypt` vs SHA-256 and cost 10 vs cost 14):** SHA-256 is designed to be very fast, so an attacker can try billions of password guesses per second if hashes leak, whereas `bcrypt` adds a per-password salt and a slow cost factor. When I timed `bcrypt.hash` on my machine, cost `10` took `58 ms`, cost `12` took `227 ms`, and cost `14` took `916 ms` (about 16 times slower than cost `10`). Higher cost slows down brute-force attacks, while also making normal logins noticeably slower if set too high.
3. **Tampering (`role` changed to `admin` without re-signing vs `jwt.decode`):** Changing `role` to `"admin"` in the payload without updating the HMAC signature causes `jwt.verify` to fail with `JsonWebTokenError: invalid signature`, so `requireAuth` returns `401`. In my test, `jwt.decode` still parsed and showed `"role":"admin"` because `decode` only Base64URL-decodes the token without checking the signature. Using `jwt.decode` for authorization would let any user fake their `role` or `sub`.
4. **Status codes (`401`, `403`, `404` examples):** Calling `GET /api/me` without a token returns `401` because the user is not authenticated (`403` and `404` would be wrong because the route exists and we do not know who the caller is yet). A signed-in normal `user` calling `DELETE /api/authors/:id` gets `403` because authentication succeeded (`401` is wrong) and the route exists (`404` is wrong), but their role lacks permission. When Bob requests Alice's book ID via `GET /api/books/:id`, the server returns `404` instead of `403` so it does not leak whether that book ID exists for someone else (and `401` would be wrong because Bob is authenticated).
5. **Login messages (wrong password vs unknown email):** Both wrong password and unknown email return the exact same `401` status, `WWW-Authenticate: Bearer` header, and `{"error":"Invalid email or password"}` body so attackers cannot enumerate registered emails. To check timing, I measured 3 requests each: wrong password took `294, 236, 245 ms` and unknown email took `230, 239, 229 ms`. Because my server runs a dummy `bcrypt.compare` when the user is missing, both paths take almost the same time (~230–250 ms) instead of revealing unknown emails with an instant response.
6. **Logout and sending the old token with `curl`:** Clicking Log out in the React app deletes the session from `localStorage` and memory, but JWTs are stateless so the server has no memory of the logout. If I copy the old token before logging out and send it to `GET /api/me` with `curl`, the server still returns `200` until the token's `exp` timestamp expires. Stopping an old token immediately on logout would require server-side token revocation (such as a blocklist or session table) or very short token lifetimes.
7. **Token storage (`localStorage` vs `httpOnly` cookie):** My client stores `{ token, user }` in `localStorage`, which makes it easy to read on reload and send in the `Authorization: Bearer` header across different origins. The main security risk is XSS: if malicious JavaScript ever runs on the page, it can read `localStorage` and steal the token. Moving the JWT into an `httpOnly` cookie hides it from JavaScript and protects against token theft via XSS, but introduces CSRF risk because browsers attach cookies automatically on cross-site requests.

## Self-Study Notes

- **72-byte `bcrypt` limit:** I learned that `bcrypt` silently ignores everything after the first 72 UTF-8 bytes of a password, which could make two different long passwords match the same hash. To enforce this properly, registration checks `Buffer.byteLength(password, 'utf8') > 72` instead of only checking `password.length`.
- **Dummy hash timing check:** Even with identical error text, skipping `bcrypt.compare` when an email is missing makes unknown-email requests much faster (~1 ms vs ~230 ms). At server startup I pre-hash a fixed dummy string with cost `12` and run `bcrypt.compare` against it whenever `User.findOne` returns `null`.
- **Generating `JWT_SECRET` with `node:crypto`:** Instead of typing a weak string like `"secret"`, I used Node's `node:crypto` `randomBytes(32).toString('hex')` to create a 64-character random key, and added a startup guard in `server.js` that exits with code `1` if `JWT_SECRET` is missing or shorter than 32 characters.
- **`jwt.verify` options and error handling:** I pinned `algorithms: ['HS256']` inside `jwt.verify` to prevent algorithm confusion attacks, and wrapped verification in `try/catch` so `TokenExpiredError` and `JsonWebTokenError` return `401`, while database errors from `User.findById` go to `next(err)` as `500`.
- **`WWW-Authenticate: Bearer` header:** HTTP `401 Unauthorized` responses for Bearer auth should include `WWW-Authenticate: Bearer` to tell clients which authentication scheme is expected, so I added a helper in `middleware/auth.js` and on `401` in `/api/auth/login`.
- **Short `expiresIn` for testing:** Instead of waiting an hour to test token expiration, I signed a test token using `expiresIn: '1s'` and waited 2 seconds before calling `GET /api/me`, confirming the `401` response.
- **Refresh tokens (concept only):** A refresh token is a longer-lived credential (stored more securely, often rotated on the server) used only to issue new short-lived access tokens so users stay signed in without keeping long-lived access JWTs. I kept this as a study note only and did not implement refresh tokens here.

## Challenges Faced

- Starting from an empty folder meant designing the whole `server/`, `client/`, Docker `compose.yaml`, and `.env.example` layout from scratch without relying on old files.
- During early testing, I noticed `User.create()` still exposed `passwordHash` in the JSON response even with `select: false` on the schema, so I updated `server/models/transform.js` to always delete `ret.passwordHash` in `toJSON`, and added `WWW-Authenticate: Bearer` to all `401` responses.
- While testing multi-user isolation, I caught a bug where `GET /api/stats` queried all books instead of filtering by `owner: req.user._id`, and fixed it so each user sees only their own reading stats.
- On the React client, setting the request token inside `useEffect` caused page reloads on `/books` to fire the first API call without an `Authorization` header and trigger a `401` redirect; initializing the token synchronously in `AuthContext.jsx` solved this.
- While running tests, I accidentally ran into an empty `server/package.json` file (missing `scripts` and `dependencies`) and Docker Desktop not running, which taught me to check `npm run` scripts and container health before running endpoint tests.
- Used Vite to set up the base React client scaffolding in `client/` without using a Vite proxy, connecting directly to `VITE_API_URL`.
