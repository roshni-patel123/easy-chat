const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const accessSecret = () => process.env.JWT_ACCESS_SECRET || 'change-this-access-secret';
const refreshSecret = () => process.env.JWT_REFRESH_SECRET || 'change-this-refresh-secret';

exports.signAccessToken = (user) => jwt.sign(
  {
    sub: user.id,
    role: user.role?.name || user.roleName || 'user'
  },
  accessSecret(),
  {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m'
  }
);

exports.signRefreshToken = (user, tokenId) => jwt.sign(
  {
    sub: user.id,
    jti: tokenId
  },
  refreshSecret(),
  {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  }
);

exports.verifyAccessToken = (token) => jwt.verify(token, accessSecret());
exports.verifyRefreshToken = (token) => jwt.verify(token, refreshSecret());
exports.hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
exports.randomToken = () => crypto.randomBytes(32).toString('hex');
