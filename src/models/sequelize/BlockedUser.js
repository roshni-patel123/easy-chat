const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('BlockedUser', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  blockerId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  blockedId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  reason: { type: DataTypes.STRING(240), allowNull: true }
}, {
  tableName: 'blocked_users',
  indexes: [
    { unique: true, fields: ['blocker_id', 'blocked_id'] }
  ]
});
