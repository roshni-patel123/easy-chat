const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('Notification', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  type: { type: DataTypes.STRING(60), allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: false },
  body: { type: DataTypes.STRING(500), allowNull: true },
  payload: { type: DataTypes.JSON, allowNull: true },
  readAt: { type: DataTypes.DATE, allowNull: true }
}, {
  tableName: 'notifications',
  indexes: [
    { fields: ['user_id', 'read_at'] }
  ]
});
