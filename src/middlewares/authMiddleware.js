const { User, Role } = require('../models');
const ApiError = require('../utils/apiError');
const { verifyAccessToken } = require('../utils/tokens');

exports.authenticate = async (req, res, next) => {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null;
    const token = bearer || req.cookies?.accessToken;

    if (!token) {
      throw new ApiError(401, 'Authentication required.');
    }

    const payload = verifyAccessToken(token);
    const user = await User.findByPk(payload.sub, {
      include: [{ model: Role, as: 'role' }]
    });

    if (!user || user.status === 'blocked' || !user.emailVerified || user.status === 'pending_verification') {
      throw new ApiError(401, 'Invalid, blocked, or unverified user. Please verify your email.');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error.statusCode ? error : new ApiError(401, 'Invalid or expired token.'));
  }
};

exports.requireAdmin = (req, res, next) => {
  if (req.user?.role?.name !== 'admin') {
    next(new ApiError(403, 'Admin access required.'));
    return;
  }

  next();
};
