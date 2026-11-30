const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('ContactNickname', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false }, // User who sets the nickname
  contactId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false }, // User whose nickname is set
  nickname: { type: DataTypes.STRING(255), allowNull: false }
}, {
  tableName: 'contact_nicknames',
  indexes: [
    { unique: true, fields: ['user_id', 'contact_id'] },
    { fields: ['user_id'] }
  ]
});
