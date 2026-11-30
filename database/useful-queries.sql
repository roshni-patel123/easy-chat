-- =============================================================================
-- Useful MySQL queries for Chat MVC App
-- Run after setup:  mysql -u root -p chat_mvc_app
-- =============================================================================

-- List tables
SHOW TABLES;

-- Count users / chats / messages
SELECT
  (SELECT COUNT(*) FROM users) AS users,
  (SELECT COUNT(*) FROM chats) AS chats,
  (SELECT COUNT(*) FROM messages) AS messages;

-- Promote a user to admin (role_id 2)
-- UPDATE users SET role_id = 2, status = 'active', email_verified = 1 WHERE email = 'you@example.com';

-- Activate a pending user (skip email OTP during local testing)
-- UPDATE users
-- SET status = 'active', email_verified = 1, email_verified_at = NOW()
-- WHERE email = 'you@example.com';

-- Reset failed login lock
-- UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE email = 'you@example.com';

-- Recent messages in a chat
-- SELECT id, sender_id, type, LEFT(body, 80) AS preview, created_at
-- FROM messages
-- WHERE chat_id = 1
-- ORDER BY created_at DESC
-- LIMIT 50;

-- Open abuse reports
-- SELECT id, reporter_id, reported_user_id, reason, status, created_at
-- FROM reports
-- WHERE status = 'open'
-- ORDER BY created_at DESC;

-- Drop everything and re-run setup (DESTRUCTIVE)
-- DROP DATABASE IF EXISTS chat_mvc_app;
-- Then: mysql -u root -p < database/setup.sql
