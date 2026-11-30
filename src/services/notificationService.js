/**
 * Notification Service
 * Handles all notification CRUD and real-time socket emission.
 */
const { Op } = require('sequelize');
const { Notification, User } = require('../models');
const ApiError = require('../utils/apiError');

/**
 * Get paginated notifications for a user.
 * @param {number} userId
 * @param {number} page
 * @param {number} limit
 */
exports.getNotifications = async (userId, page = 1, limit = 20) => {
  const safeLimit = Math.min(Number(limit) || 20, 100);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * safeLimit;

  const [notifications, unreadCount] = await Promise.all([
    Notification.findAll({
      where: { userId },
      order: [['createdAt', 'DESC']],
      limit: safeLimit,
      offset
    }),
    Notification.count({ where: { userId, readAt: null } })
  ]);

  return { notifications, unreadCount, page: Number(page), limit: safeLimit };
};

/**
 * Get count of unread notifications for a user.
 * @param {number} userId
 */
exports.getUnreadCount = async (userId) => {
  const count = await Notification.count({ where: { userId, readAt: null } });
  return { unreadCount: count };
};

/**
 * Mark a single notification as read.
 * @param {number|string} notificationId
 * @param {number} userId - verify ownership
 */
exports.markRead = async (notificationId, userId) => {
  const notification = await Notification.findOne({
    where: { id: notificationId, userId }
  });

  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  if (!notification.readAt) {
    await notification.update({ readAt: new Date() });
  }

  return notification;
};

/**
 * Mark all notifications as read for a user.
 * @param {number} userId
 */
exports.markAllRead = async (userId) => {
  const [count] = await Notification.update(
    { readAt: new Date() },
    { where: { userId, readAt: null } }
  );
  return { updated: count };
};

/**
 * Create a notification record and optionally emit via Socket.IO.
 * @param {number}  userId   - recipient user
 * @param {string}  type     - e.g. 'message', 'group_invite', 'announcement'
 * @param {string}  title    - short title
 * @param {string}  body     - notification body text
 * @param {object}  payload  - extra data (chatId, messageId, etc.)
 * @param {object}  io       - Socket.IO server instance (optional)
 */
exports.createNotification = async (userId, type, title, body, payload = {}, io = null) => {
  const notification = await Notification.create({
    userId,
    type,
    title,
    body,
    payload
  });

  // Emit real-time notification via Socket.IO if server is provided
  if (io) {
    const unreadCount = await Notification.count({ where: { userId, readAt: null } });
    io.to(`user:${userId}`).emit('new_notification', {
      notification,
      unreadCount
    });
    io.to(`user:${userId}`).emit('unread_count', { unreadCount });
  }

  return notification;
};

/**
 * Delete a single notification (ownership check).
 * @param {number|string} notificationId
 * @param {number} userId
 */
exports.deleteNotification = async (notificationId, userId) => {
  const notification = await Notification.findOne({
    where: { id: notificationId, userId }
  });

  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  await notification.destroy();
};

/**
 * Bulk-create notifications for multiple users (e.g. announcements).
 * @param {number[]} userIds
 * @param {string}   type
 * @param {string}   title
 * @param {string}   body
 * @param {object}   payload
 * @param {object}   io
 */
exports.broadcastNotification = async (userIds, type, title, body, payload = {}, io = null) => {
  const records = userIds.map((uid) => ({ userId: uid, type, title, body, payload }));
  const notifications = await Notification.bulkCreate(records);

  if (io) {
    for (const uid of userIds) {
      const unreadCount = await Notification.count({ where: { userId: uid, readAt: null } });
      const userNotif = notifications.find(n => n.userId === uid);
      io.to(`user:${uid}`).emit('new_notification', {
        notification: userNotif,
        unreadCount
      });
      io.to(`user:${uid}`).emit('unread_count', { unreadCount });
    }
  }

  return notifications;
};
