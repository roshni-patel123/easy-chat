const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('ChatMember', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  chatId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  role: { type: DataTypes.ENUM('member', 'admin', 'owner'), allowNull: false, defaultValue: 'member' },
  mutedUntil: { type: DataTypes.DATE, allowNull: true },
  pinnedAt: { type: DataTypes.DATE, allowNull: true },
  archivedAt: { type: DataTypes.DATE, allowNull: true },
  deletedAtForUser: { type: DataTypes.DATE, allowNull: true },
  lastReadMessageId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true }
}, {
  tableName: 'chat_members',
  indexes: [
    { unique: true, fields: ['chat_id', 'user_id'] },
    { fields: ['user_id'] },
    { fields: ['chat_id'] }
  ]
});
