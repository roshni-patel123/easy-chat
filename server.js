require('dotenv').config();

const http = require('http');
const app = require('./src/app');
const { initializeSocket } = require('./src/sockets/chatSocket');

const PORT = process.env.PORT || 7000;
const server = http.createServer(app);

const io = initializeSocket(server);
app.set('io', io);

const { sequelize } = require('./src/models');

const addColumnsIfMissing = async () => {
  try {
    const [columns] = await sequelize.query("SHOW FULL COLUMNS FROM `users`;");
    const colNames = columns.map(c => c.Field || c.field);
    const usernameColumn = columns.find(c => (c.Field || c.field) === 'username');

    if (usernameColumn && usernameColumn.Collation !== 'utf8mb4_bin') {
      console.log('[Database] Updating users.username collation to utf8mb4_bin for case-sensitive usernames');
      await sequelize.query("ALTER TABLE `users` MODIFY `username` VARCHAR(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL;");
    }
    
    if (!colNames.includes('email_verified')) {
      console.log('[Database] Dynamically adding column: email_verified');
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `email_verified` TINYINT(1) NOT NULL DEFAULT 0;");
    }
    if (!colNames.includes('otp_hash')) {
      console.log('[Database] Dynamically adding column: otp_hash');
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `otp_hash` VARCHAR(191) NULL;");
    }
    if (!colNames.includes('otp_expires_at')) {
      console.log('[Database] Dynamically adding column: otp_expires_at');
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `otp_expires_at` DATETIME NULL;");
    }
    if (!colNames.includes('otp_attempts')) {
      console.log('[Database] Dynamically adding column: otp_attempts');
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `otp_attempts` INT UNSIGNED NOT NULL DEFAULT 0;");
    }
    if (!colNames.includes('public_key')) {
      console.log('[Database] Dynamically adding column: public_key');
      await sequelize.query('ALTER TABLE `users` ADD COLUMN `public_key` LONGTEXT NULL;');
    }
    if (!colNames.includes('e2ee_enabled')) {
      console.log('[Database] Dynamically adding column: e2ee_enabled');
      await sequelize.query('ALTER TABLE `users` ADD COLUMN `e2ee_enabled` TINYINT(1) NOT NULL DEFAULT 0;');
    }

    // Ensure messages.type ENUM includes poll
    try {
      const [msgCols] = await sequelize.query("SHOW COLUMNS FROM `messages` LIKE 'type';");
      const typeCol = msgCols[0];
      if (typeCol && typeCol.Type && !String(typeCol.Type).includes("'poll'")) {
        console.log('[Database] Adding poll to messages.type ENUM');
        await sequelize.query(
          "ALTER TABLE `messages` MODIFY COLUMN `type` ENUM('text','image','video','audio','file','emoji','gif','poll','system') NOT NULL DEFAULT 'text';"
        );
      }
    } catch (enumErr) {
      console.warn('[Database] messages.type ENUM update skipped:', enumErr.message);
    }
  } catch (err) {
    console.error('[Database] Dynamic column sync error:', err.message);
  }
};

const mergeDuplicateDirectChats = async () => {
  try {
    const { Chat, ChatMember, Message } = require('./src/models');
    
    // Find all direct chats with their members
    const directChats = await Chat.findAll({
      where: { type: 'direct' },
      include: [{ model: ChatMember, as: 'chatMembers' }]
    });

    const chatGroups = {};
    for (const chat of directChats) {
      if (chat.chatMembers) {
        const memberIds = chat.chatMembers.map(m => Number(m.userId)).sort((a, b) => a - b);
        if (memberIds.length === 2) {
          const key = memberIds.join(',');
          if (!chatGroups[key]) {
            chatGroups[key] = [];
          }
          chatGroups[key].push(chat);
        }
      }
    }

    for (const [key, chats] of Object.entries(chatGroups)) {
      if (chats.length > 1) {
        console.log(`[Database Cleanup] Found ${chats.length} duplicate direct chats for user pair [${key}]. Merging...`);
        
        // Sort oldest first
        chats.sort((a, b) => a.createdAt - b.createdAt);
        const primaryChat = chats[0];
        const duplicates = chats.slice(1);

        for (const duplicate of duplicates) {
          // 1. Move messages to primary chat
          await Message.update(
            { chatId: primaryChat.id },
            { where: { chatId: duplicate.id } }
          );

          // 2. Delete duplicate members
          await ChatMember.destroy({ where: { chatId: duplicate.id } });

          // 3. Delete duplicate Chat
          await Chat.destroy({ where: { id: duplicate.id } });
        }
        console.log(`[Database Cleanup] Successfully merged duplicate chats for pair [${key}] into primary chat ID: ${primaryChat.id}`);
      }
    }
  } catch (err) {
    console.error('[Database Cleanup] Error merging duplicate direct chats:', err.message);
  }
};

addColumnsIfMissing()
  .then(() => sequelize.sync())
  .then(() => mergeDuplicateDirectChats())
  .then(() => {
    console.log('Database schema synchronized successfully.');
    server.listen(PORT, () => {
      console.log(`Chat MVC app running at http://localhost:${PORT}`);
    });
  })
  .catch(err => {
    console.error('Failed to synchronize database schema:', err);
    // Boot the server anyway as a fallback
    server.listen(PORT, () => {
      console.log(`Chat MVC app running at http://localhost:${PORT} (Database sync failed)`);
    });
  });
