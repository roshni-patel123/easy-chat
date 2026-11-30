const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('Message', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  chatId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  senderId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  replyToMessageId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  type: { type: DataTypes.ENUM('text', 'image', 'video', 'audio', 'file', 'emoji', 'gif', 'poll', 'system'), allowNull: false, defaultValue: 'text' },
  body: { type: DataTypes.TEXT('long'), allowNull: true },
  mediaUrl: { type: DataTypes.STRING(1000), allowNull: true },
  metadata: { type: DataTypes.JSON, allowNull: true },
  reactions: { type: DataTypes.JSON, allowNull: true },
  editedAt: { type: DataTypes.DATE, allowNull: true },
  deletedForEveryoneAt: { type: DataTypes.DATE, allowNull: true },
  forwardedFromMessageId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true }
}, {
  tableName: 'messages',
  indexes: [
    { fields: ['chat_id', 'created_at'] },
    { fields: ['sender_id'] },
    { fields: ['reply_to_message_id'] }
  ]
});
