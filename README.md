<<<<<<< HEAD
# Chat MVC App

Realtime messaging app (WhatsApp-style UI) built with **Node.js**, **Express**, **Socket.IO**, **Sequelize**, and **MySQL**.

Features include direct & group chats, media uploads, polls, emoji/GIF pickers, end-to-end encryption (client-side), reactions, pin/archive, and an admin dashboard.

---

## Requirements

| Tool | Version |
|------|---------|
| Node.js | 18+ (LTS recommended) |
| npm | 9+ |
| MySQL or MariaDB | 8.0+ / 10.4+ |
| Redis (optional) | 7+ — app falls back to in-memory cache if Redis is down |

---

## Quick start

```bash
# 1) Clone
git clone https://github.com/<YOUR_USERNAME>/chat-mvc-app.git
cd chat-mvc-app

# 2) Install dependencies
npm install

# 3) Environment file
# Windows (PowerShell / CMD)
copy .env.example .env

# macOS / Linux
cp .env.example .env

# 4) Create MySQL database + tables
mysql -u root -p < database/setup.sql

# 5) Edit .env — set DB_PASSWORD, JWT secrets, and PORT if needed

# 6) Run
npm run dev
```

Open **http://localhost:7080** (or the `PORT` in your `.env`).

| Script | Command |
|--------|---------|
| Development (auto-reload) | `npm run dev` |
| Production | `npm start` |

---

## Environment (`.env`)

Copy from `.env.example` and fill in values:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=chat_mvc_app
PORT=7080
NODE_ENV=development

JWT_ACCESS_SECRET=replace-with-long-random-access-secret
JWT_REFRESH_SECRET=replace-with-long-random-refresh-secret

CORS_ORIGIN=http://localhost:7080,http://localhost:3000
APP_URL=http://localhost:7080
CLIENT_URL=http://localhost:7080
APP_NAME=ChatApp

# Optional — GIF search
GIPHY_API_KEY=
TENOR_API_KEY=

# Optional — email OTP / password reset (Gmail App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourgmail@gmail.com
SMTP_PASS=your_google_app_password
EMAIL_FROM="ChatApp" <yourgmail@gmail.com>

# Local testing without real SMTP
ALLOW_TEST_EMAIL_TRANSPORT=true
ALLOW_DEV_OTP=true
REQUIRE_EMAIL_DELIVERY=false
```

**Tips**

- Generate secrets: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- With `ALLOW_DEV_OTP=true`, OTP/reset codes can appear in the UI/logs for local testing.
- Never commit `.env` (it is gitignored).

---

## Database setup

### Option A — CLI (recommended)

```bash
# Create DB + all tables (roles, users, chats, messages, …)
mysql -u root -p < database/setup.sql
```

Windows (if `mysql` is on PATH):

```powershell
Get-Content database\setup.sql | mysql -u root -p
```

Or from the MySQL shell:

```sql
SOURCE /full/path/to/chat-mvc-app/database/setup.sql;
```

### Option B — phpMyAdmin / MySQL Workbench

1. Create a database named `chat_mvc_app` (utf8mb4).
2. Import `database/setup.sql`.

### Option C — Docker Compose

```bash
# Ensure .env exists (DB_PASSWORD, DB_NAME, PORT)
docker compose up --build
```

Compose starts **MySQL**, **Redis**, and the app. Schema is initialized from `database/production-schema.sql` on first MySQL boot; the Node process also runs `sequelize.sync()` and light column migrations on startup.

### Verify setup

```bash
mysql -u root -p -e "USE chat_mvc_app; SHOW TABLES;"
```

You should see tables such as: `roles`, `users`, `chats`, `chat_members`, `messages`, `message_reads`, `notifications`, `refresh_tokens`, `blocked_users`, `user_sessions`, `reports`, `contact_nicknames`, `groups`, `group_members`.

### Useful SQL

See **`database/useful-queries.sql`** for count checks, promote-to-admin, activate user, etc.

Examples:

```sql
USE chat_mvc_app;

-- Promote admin
UPDATE users
SET role_id = 2, status = 'active', email_verified = 1
WHERE email = 'you@example.com';

-- Activate user without email flow (local only)
UPDATE users
SET status = 'active', email_verified = 1, email_verified_at = NOW()
WHERE email = 'you@example.com';

-- Wipe and recreate (DESTRUCTIVE)
DROP DATABASE IF EXISTS chat_mvc_app;
-- then re-run: mysql -u root -p < database/setup.sql
```

### Schema files

| File | Purpose |
|------|---------|
| `database/setup.sql` | **Fresh install** — full schema for current app |
| `database/useful-queries.sql` | Handy admin / debug queries |
| `database/production-schema.sql` | Older prod baseline (Docker init) |
| `database/schema.sql` | Legacy room-chat schema (not used by current SPA) |

On every app start, `server.js` runs `sequelize.sync()` and adds missing columns (E2EE keys, poll message type, etc.) if needed.

---

## First login / admin

1. Open the app → **Sign up** with email + password.
2. Complete OTP (or use `ALLOW_DEV_OTP` in local mode).
3. Promote yourself to admin in MySQL:

```sql
UPDATE users
SET role_id = 2, status = 'active', email_verified = 1
WHERE email = 'you@example.com';
```

4. Refresh — the admin dashboard button appears in the header.

---

## Optional integrations

### Redis

Not required. If Redis is unavailable, the app uses an in-memory cache.

```env
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

### GIF search

Without keys, sample GIFs still work. For live search:

1. [GIPHY](https://developers.giphy.com/dashboard/) and/or [Tenor](https://tenor.com/developer/keyregistration)
2. Set `GIPHY_API_KEY` / `TENOR_API_KEY` in `.env`

### Email (Gmail)

1. Enable 2-Step Verification  
2. Create an [App Password](https://myaccount.google.com/apppasswords)  
3. Set `SMTP_*` and `REQUIRE_EMAIL_DELIVERY=true` for production  

---

## Project structure

```text
chat-mvc-app/
├── server.js                 # HTTP + Socket.IO + DB sync
├── public/                   # SPA (HTML / CSS / JS), E2EE, icons
├── src/
│   ├── app.js                # Express app
│   ├── config/               # Sequelize, Redis, DB pool
│   ├── controllers/          # Route handlers
│   ├── middlewares/          # Auth, validation, security
│   ├── models/sequelize/     # ORM models
│   ├── routes/               # API + page routes
│   ├── services/             # Business logic
│   ├── sockets/              # Realtime chat events
│   └── validators/           # Joi schemas
├── database/
│   ├── setup.sql             # Fresh DB install
│   └── useful-queries.sql    # Helper queries
├── uploads/                  # User media (gitignored contents)
├── .env.example
└── package.json
```

---

## API overview (high level)

| Area | Prefix |
|------|--------|
| Auth | `/api/auth` |
| Users / E2EE / nicknames | `/api/users` |
| Chats | `/api/chat` |
| Messages / polls | `/api/messages` |
| Groups | `/api/groups` |
| Uploads | `/api/uploads` |
| Admin | `/api/admin` |
| Emojis / GIFs | `/api/emojis`, `/api/gifs` |

Realtime events go through **Socket.IO** (send, seen, typing, reactions, polls, etc.).

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `ECONNREFUSED` MySQL | Start MySQL; check `DB_HOST` / `DB_PASSWORD` / `DB_NAME` |
| Tables missing | Run `mysql -u root -p < database/setup.sql` then restart app |
| Port in use | Change `PORT` in `.env` |
| OTP / email failures | Set `ALLOW_DEV_OTP=true` and `ALLOW_TEST_EMAIL_TRANSPORT=true` locally |
| Upload errors | Ensure `uploads/` exists and is writable |
| CORS errors | Add your origin to `CORS_ORIGIN` |

---

## License

ISC
=======
# easy-chat
>>>>>>> 6ee04cc5b662e298a812bed7df91396dfe3303d3
