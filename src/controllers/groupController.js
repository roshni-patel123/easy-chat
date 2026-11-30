/**
 * Group Controller
 * Interacts with groupService to manage group chat lifecycle and members.
 */
const groupService = require('../services/groupService');

exports.create = async (req, res) => {
  const chat = await groupService.createGroup(req.body, req.user);
  
  // Real-time socket join/notification can be done here or on socket connection
  const io = req.app.get('io');
  if (io) {
    chat.members.forEach((member) => {
      io.to(`user:${member.id}`).emit('group_created', { chatId: chat.id, title: chat.title });
    });
  }

  res.status(201).json({ chat });
};

exports.update = async (req, res) => {
  const chat = await groupService.updateGroup(req.params.id, req.body, req.user);

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${chat.id}`).emit('group_updated', chat);
  }

  res.json({ chat });
};

exports.remove = async (req, res) => {
  await groupService.deleteGroup(req.params.id, req.user);

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${req.params.id}`).emit('group_deleted', { chatId: Number(req.params.id) });
  }

  res.status(204).send();
};

exports.get = async (req, res) => {
  const group = await groupService.getGroup(req.params.id, req.user);
  res.json({ group });
};

exports.list = async (req, res) => {
  const groups = await groupService.listUserGroups(req.user);
  res.json({ groups });
};

exports.addMembers = async (req, res) => {
  const { memberIds } = req.body;
  const chat = await groupService.addMembers(req.params.id, memberIds, req.user);

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${chat.id}`).emit('group_members_added', { chatId: chat.id, members: chat.members });
    memberIds.forEach((uid) => {
      io.to(`user:${uid}`).emit('added_to_group', { chatId: chat.id, title: chat.title });
    });
  }

  res.json({ chat });
};

exports.removeMember = async (req, res) => {
  const { id: chatId, userId } = req.params;
  await groupService.removeMember(chatId, userId, req.user);

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${chatId}`).emit('group_member_removed', { chatId: Number(chatId), userId: Number(userId) });
    io.to(`user:${userId}`).emit('removed_from_group', { chatId: Number(chatId) });
  }

  res.status(204).send();
};

exports.promote = async (req, res) => {
  const { id: chatId, userId } = req.params;
  const member = await groupService.promoteMember(chatId, userId, req.user);

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${chatId}`).emit('group_member_promoted', { chatId: Number(chatId), userId: Number(userId), role: 'admin' });
  }

  res.json({ message: 'Member promoted to admin.', member });
};

exports.demote = async (req, res) => {
  const { id: chatId, userId } = req.params;
  const member = await groupService.demoteMember(chatId, userId, req.user);

  const io = req.app.get('io');
  if (io) {
    io.to(`chat:${chatId}`).emit('group_member_demoted', { chatId: Number(chatId), userId: Number(userId), role: 'member' });
  }

  res.json({ message: 'Admin demoted to member.', member });
};
