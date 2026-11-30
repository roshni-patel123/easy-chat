const db = require('../config/database');

exports.create = async ({ roomId, username, message }) => {
  const cleanUsername = String(username || '').trim();
  const cleanMessage = String(message || '').trim();

  if (!roomId || !cleanUsername || !cleanMessage) {
    throw new Error('Room, username, and message are required.');
  }

  const [result] = await db.execute(
    'INSERT INTO legacy_messages (room_id, username, message) VALUES (?, ?, ?)',
    [roomId, cleanUsername, cleanMessage]
  );

  const [rows] = await db.execute(
    `SELECT id, room_id AS roomId, username, message, created_at AS createdAt
     FROM legacy_messages
     WHERE id = ?`,
    [result.insertId]
  );

  return rows[0];
};

exports.findRecentByRoomId = async (roomId, limit = 50) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);

  const [rows] = await db.execute(
    `SELECT id, room_id AS roomId, username, message, created_at AS createdAt
     FROM legacy_messages
     WHERE room_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ${safeLimit}`,
    [roomId]
  );

  return rows.reverse();
};

exports.updateOwnMessage = async ({ messageId, roomId, username, message }) => {
  const cleanUsername = String(username || '').trim();
  const cleanMessage = String(message || '').trim();

  if (!messageId || !roomId || !cleanUsername || !cleanMessage) {
    throw new Error('Message, room, username, and new text are required.');
  }

  await db.execute(
    `UPDATE legacy_messages
     SET message = ?
     WHERE id = ? AND room_id = ? AND username = ?`,
    [cleanMessage, messageId, roomId, cleanUsername]
  );

  const [rows] = await db.execute(
    `SELECT id, room_id AS roomId, username, message, created_at AS createdAt
     FROM legacy_messages
     WHERE id = ? AND room_id = ? AND username = ?
     LIMIT 1`,
    [messageId, roomId, cleanUsername]
  );

  return rows[0] || null;
};

exports.deleteOwnMessage = async ({ messageId, roomId, username }) => {
  const cleanUsername = String(username || '').trim();

  if (!messageId || !roomId || !cleanUsername) {
    throw new Error('Message, room, and username are required.');
  }

  const [result] = await db.execute(
    `DELETE FROM legacy_messages
     WHERE id = ? AND room_id = ? AND username = ?`,
    [messageId, roomId, cleanUsername]
  );

  return result.affectedRows > 0;
};
