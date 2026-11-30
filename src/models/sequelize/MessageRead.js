const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('MessageRead', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  messageId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  deliveredAt: { type: DataTypes.DATE, allowNull: true },
  seenAt: { type: DataTypes.DATE, allowNull: true }
}, {
  tableName: 'message_reads',
  indexes: [
    { unique: true, fields: ['message_id', 'user_id'] }
  ]
});
