/**
 * Admin Controller
 * High-privilege actions for dashboard operations, user blocking, global announcements, and system analytics.
 */
const { Op } = require('sequelize');
const { User, Chat, Report, UserSession, Message, Notification, Role } = require('../models');
const ApiError = require('../utils/apiError');
const notificationService = require('../services/notificationService');

exports.users = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const offset = (page - 1) * limit;
  const search = String(req.query.search || '').trim();

  const where = {};
  if (search) {
    where[Op.or] = [
      { username: { [Op.like]: `%${search}%` } },
      { email: { [Op.like]: `%${search}%` } }
    ];
  }

  const { count, rows } = await User.findAndCountAll({
    where,
    include: [{ model: Role, as: 'role' }],
    attributes: { exclude: ['passwordHash', 'emailOtpHash', 'resetTokenHash'] },
    order: [['createdAt', 'DESC']],
    limit,
    offset
  });

  res.json({ users: rows, total: count, page, limit });
};

exports.chats = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const offset = (page - 1) * limit;

  const { count, rows } = await Chat.findAndCountAll({
    order: [['createdAt', 'DESC']],
    limit,
    offset
  });

  // Calculate member count for each chat dynamically
  const chatsWithCounts = await Promise.all(rows.map(async (chat) => {
    const memberCount = await chat.countMembers();
    const messageCount = await Message.count({ where: { chatId: chat.id } });
    return {
      ...chat.toJSON(),
      memberCount,
      messageCount
    };
  }));

  res.json({ chats: chatsWithCounts, total: count, page, limit });
};

exports.deleteUser = async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  if (user.id === req.user.id) throw new ApiError(400, 'You cannot delete yourself.');

  await user.destroy();
  res.status(204).send();
};

exports.deleteChat = async (req, res) => {
  const chat = await Chat.findByPk(req.params.id);
  if (!chat) throw new ApiError(404, 'Chat not found.');

  await chat.destroy();
  res.status(204).send();
};

exports.blockUser = async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  if (user.id === req.user.id) throw new ApiError(400, 'You cannot block yourself.');

  await user.update({ status: 'blocked' });

  // Disconnect user socket sessions immediately
  const io = req.app.get('io');
  if (io) {
    io.to(`user:${user.id}`).emit('account_locked', { reason: 'Your account has been suspended by an administrator.' });
  }

  res.json({ message: 'User blocked globally.', user });
};

exports.unblockUser = async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');

  await user.update({ status: 'active' });
  res.json({ message: 'User unblocked globally.', user });
};

exports.reports = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const offset = (page - 1) * limit;
  const status = req.query.status;

  const where = {};
  if (status) where.status = status;

  const { count, rows } = await Report.findAndCountAll({
    where,
    include: [
      { model: User, as: 'reporter', attributes: ['id', 'username', 'email', 'avatarUrl'] },
      { model: User, as: 'reportedUser', attributes: ['id', 'username', 'email', 'avatarUrl'] },
      { model: Chat, as: 'chat', attributes: ['id', 'type', 'title'] },
      { model: Message, as: 'message', attributes: ['id', 'type', 'body', 'mediaUrl'] }
    ],
    order: [['createdAt', 'DESC']],
    limit,
    offset
  });

  res.json({ reports: rows, total: count, page, limit });
};

exports.updateReport = async (req, res) => {
  const { status } = req.body;
  const report = await Report.findByPk(req.params.id);
  if (!report) throw new ApiError(404, 'Report not found.');

  const allowed = ['open', 'reviewing', 'closed'];
  if (!allowed.includes(status)) {
    throw new ApiError(422, `Status must be one of: ${allowed.join(', ')}`);
  }

  await report.update({ status });
  res.json({ message: 'Report status updated.', report });
};

exports.analytics = async (req, res) => {
  const [
    totalUsers,
    activeUsers,
    blockedUsers,
    totalChats,
    directChats,
    groupChats,
    totalMessages,
    openReports,
    activeSessions,
    messagesLast24h,
    newUsersLast7d
  ] = await Promise.all([
    User.count(),
    User.count({ where: { status: 'active' } }),
    User.count({ where: { status: 'blocked' } }),
    Chat.count(),
    Chat.count({ where: { type: 'direct' } }),
    Chat.count({ where: { type: 'group' } }),
    Message.count(),
    Report.count({ where: { status: 'open' } }),
    UserSession.count({ where: { revokedAt: null } }),
    Message.count({ where: { createdAt: { [Op.gt]: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
    User.count({ where: { createdAt: { [Op.gt]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } })
  ]);

  res.json({
    totalUsers,
    activeUsers,
    blockedUsers,
    totalChats,
    directChats,
    groupChats,
    totalMessages,
    openReports,
    activeSessions,
    messagesLast24h,
    newUsersLast7d
  });
};

exports.sessions = async (req, res) => {
  const sessions = await UserSession.findAll({
    where: { revokedAt: null },
    include: [{ model: User, as: 'user', attributes: ['id', 'username', 'email', 'avatarUrl'] }],
    order: [['createdAt', 'DESC']],
    limit: 100
  });

  res.json({ sessions });
};

exports.sendAnnouncement = async (req, res) => {
  const { title, body } = req.body;
  if (!title || !body) {
    throw new ApiError(422, 'Title and body are required for global announcement.');
  }

  // Find all active/pending users
  const users = await User.findAll({ where: { status: { [Op.ne]: 'blocked' } }, attributes: ['id'] });
  const userIds = users.map((u) => u.id);

  // Broadcast using notificationService
  const io = req.app.get('io');
  await notificationService.broadcastNotification(userIds, 'announcement', title, body, {}, io);

  res.status(201).json({ message: `Announcement sent to ${userIds.length} users.` });
};
