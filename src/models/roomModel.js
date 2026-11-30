const db = require('../config/database');

exports.findOrCreateByName = async (name) => {
  const cleanName = String(name || '').trim();

  if (!cleanName) {
    throw new Error('Room name is required.');
  }

  await db.execute(
    'INSERT INTO legacy_rooms (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)',
    [cleanName]
  );

  const [rows] = await db.execute('SELECT * FROM legacy_rooms WHERE name = ? LIMIT 1', [cleanName]);
  return rows[0];
};

exports.findRecent = async (limit = 20) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);

  const [rows] = await db.execute(
    `SELECT
       legacy_rooms.id,
       legacy_rooms.name,
       legacy_rooms.created_at AS createdAt,
       MAX(legacy_messages.created_at) AS lastMessageAt,
       COUNT(legacy_messages.id) AS messageCount
     FROM legacy_rooms
     LEFT JOIN legacy_messages ON legacy_messages.room_id = legacy_rooms.id
     GROUP BY legacy_rooms.id, legacy_rooms.name, legacy_rooms.created_at
     ORDER BY COALESCE(MAX(legacy_messages.created_at), legacy_rooms.created_at) DESC
     LIMIT ${safeLimit}`
  );

  return rows;
};
