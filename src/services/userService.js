/**
 * User Service
 * Handles profile management, search, block/unblock, and reporting.
 */
const { Op } = require('sequelize');
const { User, Role, BlockedUser, UserSession, Report } = require('../models');
const ApiError = require('../utils/apiError');

/**
 * Get a user's public profile.
 * @param {number} userId
 */
exports.getProfile = async (userId) => {
  const user = await User.findByPk(userId, {
    include: [{ model: Role, as: 'role' }],
    attributes: { exclude: ['passwordHash', 'emailOtpHash', 'emailOtpExpiresAt', 'resetTokenHash', 'resetTokenExpiresAt'] }
  });

  if (!user) throw new ApiError(404, 'User not found.');
  return user;
};

/**
 * Update own profile (username, bio, avatarUrl).
 * @param {number} userId
 * @param {{ username?, bio?, avatarUrl? }} payload
 */
exports.updateProfile = async (userId, payload) => {
  const user = await User.unscoped().findByPk(userId);
  if (!user) throw new ApiError(404, 'User not found.');

  // Check username uniqueness if being changed
  if (payload.username && payload.username !== user.username) {
    const exists = await User.findOne({ where: { username: payload.username } });
    if (exists) throw new ApiError(409, 'Username is already taken.');
  }

  const updateData = {};
  if (payload.username) updateData.username = payload.username;
  if (payload.bio !== undefined) updateData.bio = payload.bio;
  if (payload.avatarUrl !== undefined) updateData.avatarUrl = payload.avatarUrl;
  if (payload.publicKey !== undefined) updateData.publicKey = payload.publicKey || null;
  if (payload.e2eeEnabled !== undefined) updateData.e2eeEnabled = Boolean(payload.e2eeEnabled);

  await user.update(updateData);

  return User.findByPk(userId, {
    include: [{ model: Role, as: 'role' }],
    attributes: { exclude: ['passwordHash', 'emailOtpHash', 'emailOtpExpiresAt', 'resetTokenHash', 'resetTokenExpiresAt'] }
  });
};

/**
 * Search users by username or email.
 * Excludes blocked users and the current user.
 * @param {string} query
 * @param {number} currentUserId
 * @param {number} page
 * @param {number} limit
 */
exports.searchUsers = async (query, currentUserId, page = 1, limit = 20) => {
  const safeLimit = Math.min(Number(limit) || 20, 50);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * safeLimit;
  const q = String(query || '').trim();

  if (!q) return [];

  return User.findAll({
    where: {
      id: { [Op.ne]: currentUserId },
      status: { [Op.ne]: 'blocked' },
      [Op.or]: [
        { username: { [Op.like]: `%${q}%` } },
        { email: { [Op.like]: `%${q}%` } }
      ]
    },
    attributes: ['id', 'username', 'email', 'avatarUrl', 'bio', 'lastSeenAt', 'publicKey', 'e2eeEnabled'],
    limit: safeLimit,
    offset
  });
};

/**
 * Block a user.
 * @param {number} blockerId
 * @param {number} targetId
 */
exports.blockUser = async (blockerId, targetId) => {
  if (blockerId === Number(targetId)) {
    throw new ApiError(422, 'You cannot block yourself.');
  }

  const target = await User.findByPk(targetId);
  if (!target) throw new ApiError(404, 'User not found.');

  await BlockedUser.findOrCreate({
    where: { blockerId, blockedId: targetId }
  });

  return { message: 'User blocked.' };
};

/**
 * Unblock a user.
 * @param {number} blockerId
 * @param {number} targetId
 */
exports.unblockUser = async (blockerId, targetId) => {
  const deleted = await BlockedUser.destroy({
    where: { blockerId, blockedId: targetId }
  });

  if (!deleted) throw new ApiError(404, 'Block relationship not found.');
  return { message: 'User unblocked.' };
};

/**
 * Get the list of users blocked by the current user.
 * @param {number} userId
 */
exports.getBlockedList = async (userId) => {
  const blocks = await BlockedUser.findAll({
    where: { blockerId: userId },
    include: [
      {
        model: User,
        as: 'blocked',
        attributes: ['id', 'username', 'email', 'avatarUrl']
      }
    ],
    order: [['createdAt', 'DESC']]
  });

  return blocks.map((b) => b.blocked);
};

/**
 * Report a user, chat, or message.
 * @param {number} reporterId
 * @param {{ reportedUserId?, chatId?, messageId?, reason }} payload
 */
exports.reportUser = async (reporterId, payload) => {
  const report = await Report.create({
    reporterId,
    reportedUserId: payload.reportedUserId || null,
    chatId: payload.chatId || null,
    messageId: payload.messageId || null,
    reason: payload.reason
  });

  return report;
};

/**
 * Admin: get all reports with pagination and optional status filter.
 * @param {number} page
 * @param {number} limit
 * @param {string} status
 */
exports.getReports = async (page = 1, limit = 20, status = null) => {
  const safeLimit = Math.min(Number(limit) || 20, 100);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * safeLimit;

  const where = {};
  if (status) where.status = status;

  const { count, rows } = await Report.findAndCountAll({
    where,
    include: [
      { model: User, as: 'reporter', attributes: ['id', 'username', 'avatarUrl'] },
      { model: User, as: 'reportedUser', attributes: ['id', 'username', 'avatarUrl'] }
    ],
    order: [['createdAt', 'DESC']],
    limit: safeLimit,
    offset
  });

  return { reports: rows, total: count, page: Number(page), limit: safeLimit };
};

/**
 * Admin: update report status.
 * @param {number} reportId
 * @param {string} status - 'open' | 'reviewing' | 'closed'
 */
exports.updateReportStatus = async (reportId, status) => {
  const allowed = ['open', 'reviewing', 'closed'];
  if (!allowed.includes(status)) {
    throw new ApiError(422, `Status must be one of: ${allowed.join(', ')}`);
  }

  const report = await Report.findByPk(reportId);
  if (!report) throw new ApiError(404, 'Report not found.');

  await report.update({ status });
  return report;
};

/**
 * Update a user's lastSeenAt timestamp.
 * @param {number} userId
 */
exports.updateLastSeen = async (userId) => {
  await User.update({ lastSeenAt: new Date() }, { where: { id: userId } });
};

/**
 * Publish / rotate the user's E2EE public key (private key never leaves the device).
 */
exports.publishE2eeKey = async (userId, { publicKey, e2eeEnabled = true }) => {
  const user = await User.unscoped().findByPk(userId);
  if (!user) throw new ApiError(404, 'User not found.');

  const cleanKey = String(publicKey || '').trim();
  if (!cleanKey || cleanKey.length < 40) {
    throw new ApiError(422, 'Invalid public key.');
  }

  await user.update({
    publicKey: cleanKey,
    e2eeEnabled: Boolean(e2eeEnabled)
  });

  return User.findByPk(userId, {
    include: [{ model: Role, as: 'role' }],
    attributes: { exclude: ['passwordHash', 'emailOtpHash', 'emailOtpExpiresAt', 'resetTokenHash', 'resetTokenExpiresAt'] }
  });
};

/**
 * For a list of userIds, return which ones have an active socket session.
 * @param {number[]} userIds
 */
exports.getOnlineUsers = async (userIds) => {
  if (!userIds || userIds.length === 0) return [];

  const sessions = await UserSession.findAll({
    where: {
      userId: { [Op.in]: userIds },
      revokedAt: null,
      socketId: { [Op.ne]: null }
    },
    attributes: ['userId']
  });

  return [...new Set(sessions.map((s) => s.userId))];
};

/**
 * Get all contact nicknames set by the user.
 * @param {number} userId
 */
exports.getContactNicknames = async (userId) => {
  const { ContactNickname } = require('../models');
  const nicknames = await ContactNickname.findAll({
    where: { userId }
  });
  const nicknameMap = {};
  nicknames.forEach((n) => {
    nicknameMap[n.contactId] = n.nickname;
  });
  return nicknameMap;
};

/**
 * Set nickname for a contact.
 * @param {number} userId
 * @param {number} contactId
 * @param {string} nickname
 */
exports.setContactNickname = async (userId, contactId, nickname) => {
  if (userId === Number(contactId)) {
    throw new ApiError(422, 'You cannot set a nickname for yourself.');
  }

  const { ContactNickname } = require('../models');
  const cleanNickname = String(nickname || '').trim();

  if (!cleanNickname) {
    // Delete if nickname is empty
    await ContactNickname.destroy({
      where: { userId, contactId }
    });
    return { message: 'Nickname cleared.' };
  }

  const [record, created] = await ContactNickname.findOrCreate({
    where: { userId, contactId },
    defaults: { nickname: cleanNickname }
  });

  if (!created) {
    await record.update({ nickname: cleanNickname });
  }

  return { message: 'Nickname set successfully.', nickname: cleanNickname };
};
