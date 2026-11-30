/**
 * Notification Controller
 * Interacts with notificationService.
 */
const notificationService = require('../services/notificationService');

exports.list = async (req, res) => {
  const { page, limit } = req.query;
  const result = await notificationService.getNotifications(req.user.id, page, limit);
  res.json(result);
};

exports.unreadCount = async (req, res) => {
  const result = await notificationService.getUnreadCount(req.user.id);
  res.json(result);
};

exports.markRead = async (req, res) => {
  const notification = await notificationService.markRead(req.params.id, req.user.id);
  res.json({ message: 'Notification marked as read.', notification });
};

exports.markAllRead = async (req, res) => {
  const result = await notificationService.markAllRead(req.user.id);
  res.json({ message: 'All notifications marked as read.', ...result });
};

exports.remove = async (req, res) => {
  await notificationService.deleteNotification(req.params.id, req.user.id);
  res.status(204).send();
};
