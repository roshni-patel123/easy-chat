const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('UserSession', {
  id: { type: DataTypes.STRING(64), primaryKey: true },
  userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  socketId: { type: DataTypes.STRING(120), allowNull: true },
  deviceName: { type: DataTypes.STRING(160), allowNull: true },
  ipAddress: { type: DataTypes.STRING(64), allowNull: true },
  userAgent: { type: DataTypes.STRING(500), allowNull: true },
  lastActiveAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  revokedAt: { type: DataTypes.DATE, allowNull: true }
}, {
  tableName: 'user_sessions',
  indexes: [
    { fields: ['user_id'] },
    { fields: ['socket_id'] }
  ]
});
