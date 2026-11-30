const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('Report', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  reporterId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  reportedUserId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  chatId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  messageId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  reason: { type: DataTypes.STRING(240), allowNull: false },
  status: { type: DataTypes.ENUM('open', 'reviewing', 'closed'), allowNull: false, defaultValue: 'open' }
}, {
  tableName: 'reports',
  indexes: [
    { fields: ['status'] },
    { fields: ['reporter_id'] }
  ]
});
