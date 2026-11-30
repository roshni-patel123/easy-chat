# Production Chat Architecture

## Backend

- Express REST APIs under `/api`.
- Sequelize models with MySQL relational schema in `database/production-schema.sql`.
- JWT access tokens plus refresh tokens stored in `refresh_tokens`.
- Secure HTTP-only cookies are supported, and Bearer tokens are supported for mobile/React clients.
- Socket.IO authenticates with `socket.handshake.auth.token`.
- Role-based admin middleware protects `/api/admin`.

## APIs

- Auth: `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/refresh`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/auth/verify-email`.
- Users: `/api/users/profile`, `/api/users/search`.
- Chat: `/api/chat/create`, `/api/chat/list`, `/api/chat/:id`.
- Messages: `/api/messages/send`, `/api/messages/:chatId`, `/api/messages/:id`.
- Groups: `/api/groups/create`, `/api/groups/:id`.
- Admin: `/api/admin/users`, `/api/admin/chats`, `/api/admin/reports`, `/api/admin/analytics`.

## Socket Events

- `join_chat`, `leave_chat`, `send_message`, `receive_message`.
- `typing`, `stop_typing`.
- `message_seen`, `message_delivered`.
- `online`, `offline`.
- `join_group`, `leave_group`, `group_message`.

## Frontend Recommendation

Build the production UI as a separate React app:

- React Router for auth/chat/admin pages.
- Tailwind CSS for WhatsApp Web style responsive layout.
- Context API or Redux Toolkit for auth, sockets, chat cache, notification state.
- Socket.IO client with token auth and reconnect.
- Pages: Login, Signup, Verify Email, Reset Password, Chat Inbox, Group Create Modal, Profile, Admin Dashboard.

## Redis/Queue Roadmap

This code is structured so Redis can be added next:

- `@socket.io/redis-adapter` for multi-instance Socket.IO.
- BullMQ for email OTP, password reset email, push notifications, media processing.
- Redis cache for unread counts and active-user presence.

## Deployment

1. Create a production database and run `database/production-schema.sql`.
2. Set `.env` secrets:
   - `JWT_ACCESS_SECRET`
   - `JWT_REFRESH_SECRET`
   - `DB_*`
   - `CORS_ORIGIN`
3. Use HTTPS in production and set `NODE_ENV=production`.
4. Store uploads in S3/Cloudinary for production instead of local disk.
5. Run:

```bash
docker compose up --build
```
