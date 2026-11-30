/**
 * User Controller
 * Interfaces with userService.
 */
const userService = require('../services/userService');

exports.profile = async (req, res) => {
  const profile = await userService.getProfile(req.user.id);
  res.json({ user: profile });
};

exports.updateProfile = async (req, res) => {
  const updated = await userService.updateProfile(req.user.id, req.body);
  res.json({ user: updated });
};

exports.publishE2eeKey = async (req, res) => {
  const updated = await userService.publishE2eeKey(req.user.id, req.body);
  res.json({ user: updated, message: 'E2EE public key published.' });
};

exports.search = async (req, res) => {
  const { q, page, limit } = req.query;
  const users = await userService.searchUsers(q, req.user.id, page, limit);
  res.json({ users });
};

exports.blockUser = async (req, res) => {
  const result = await userService.blockUser(req.user.id, req.params.id);
  
  // Real-time block state update to active socket connections
  const io = req.app.get('io');
  if (io) {
    io.to(`user:${req.user.id}`).emit('user_blocked', { targetId: Number(req.params.id) });
    io.to(`user:${req.params.id}`).emit('blocked_by_user', { blockerId: req.user.id });
  }

  res.json(result);
};

exports.unblockUser = async (req, res) => {
  const result = await userService.unblockUser(req.user.id, req.params.id);

  const io = req.app.get('io');
  if (io) {
    io.to(`user:${req.user.id}`).emit('user_unblocked', { targetId: Number(req.params.id) });
    io.to(`user:${req.params.id}`).emit('unblocked_by_user', { blockerId: req.user.id });
  }

  res.json(result);
};

exports.blockedList = async (req, res) => {
  const list = await userService.getBlockedList(req.user.id);
  res.json({ blocked: list });
};

exports.reportUser = async (req, res) => {
  const report = await userService.reportUser(req.user.id, req.body);
  res.status(201).json({ message: 'Report submitted successfully.', report });
};

exports.getUser = async (req, res) => {
  const profile = await userService.getProfile(req.params.id);
  res.json({ user: profile });
};

exports.getNicknames = async (req, res) => {
  const nicknames = await userService.getContactNicknames(req.user.id);
  res.json({ nicknames });
};

exports.setNickname = async (req, res) => {
  const { contactId, nickname } = req.body;
  const result = await userService.setContactNickname(req.user.id, contactId, nickname);
  res.json(result);
};
