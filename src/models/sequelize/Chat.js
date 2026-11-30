const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('Chat', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  type: { type: DataTypes.ENUM('direct', 'group'), allowNull: false },
  title: { type: DataTypes.STRING(120), allowNull: true },
  imageUrl: { type: DataTypes.STRING(500), allowNull: true },
  createdBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  lastMessageAt: { type: DataTypes.DATE, allowNull: true },
  isArchived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }
}, {
  tableName: 'chats',
  indexes: [
    { fields: ['type'] },
    { fields: ['created_by'] },
    { fields: ['last_message_at'] }
  ]
});
