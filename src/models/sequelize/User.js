const { DataTypes } = require('sequelize');
const sequelize = require('../../config/sequelize');

module.exports = sequelize.define('User', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  roleId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
  username: { type: DataTypes.STRING(60), allowNull: false, unique: true, collate: 'utf8mb4_bin' },
  email: { type: DataTypes.STRING(191), allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING(191), allowNull: false },
  avatarUrl: { type: DataTypes.STRING(500), allowNull: true },
  bio: { type: DataTypes.STRING(280), allowNull: true },
  status: { type: DataTypes.ENUM('active', 'blocked', 'pending_verification'), allowNull: false, defaultValue: 'pending_verification' },
  emailVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  otpHash: { type: DataTypes.STRING(191), allowNull: true },
  otpExpiresAt: { type: DataTypes.DATE, allowNull: true },
  otpAttempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
  emailVerifiedAt: { type: DataTypes.DATE, allowNull: true },
  emailOtpHash: { type: DataTypes.STRING(191), allowNull: true },
  emailOtpExpiresAt: { type: DataTypes.DATE, allowNull: true },
  resetTokenHash: { type: DataTypes.STRING(191), allowNull: true },
  resetTokenExpiresAt: { type: DataTypes.DATE, allowNull: true },
  failedLoginCount: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
  lockedUntil: { type: DataTypes.DATE, allowNull: true },
  lastSeenAt: { type: DataTypes.DATE, allowNull: true },
  publicKey: { type: DataTypes.TEXT('long'), allowNull: true },
  e2eeEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }
}, {
  tableName: 'users',
  defaultScope: {
    attributes: { exclude: ['passwordHash', 'emailOtpHash', 'otpHash', 'resetTokenHash'] }
  },
  scopes: {
    withSecrets: {}
  },
  indexes: [
    { fields: ['email'] },
    { fields: ['username'] },
    { fields: ['status'] }
  ]
});
