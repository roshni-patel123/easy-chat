/**
 * Group Service
 * Full group chat lifecycle management.
 */
const { Op } = require('sequelize');
const { sequelize, Chat, ChatMember, Message, User, Notification } = require('../models');
const ApiError = require('../utils/apiError');

// Safely require Group model (may not exist if schema not migrated)
let Group, GroupMember;
try {
  Group = require('./sequelize/Group');
  GroupMember = require('./sequelize/GroupMember');
} catch (_) {
  // Use Chat + ChatMember as the group model
}

/**
 * Assert that the user is a member of the group's chat.
 */
const assertMembership = async (chatId, userId, allowAdmin = false) => {
  const member = await ChatMember.findOne({ where: { chatId, userId } });
  if (!member) throw new ApiError(403, 'You are not a member of this group.');
  return member;
};

/**
 * Assert that the user is owner or admin of the group.
 */
const assertGroupAdmin = async (chatId, userId) => {
  const member = await ChatMember.findOne({ where: { chatId, userId } });
  if (!member || !['owner', 'admin'].includes(member.role)) {
    throw new ApiError(403, 'Only group admins can perform this action.');
  }
  return member;
};

/**
 * Create a new group chat.
 * @param {{ name, description, memberIds, imageUrl }} payload
 * @param {object} user - authenticated user
 */
exports.createGroup = async (payload, user) =>
  sequelize.transaction(async (transaction) => {
    const { name, description, memberIds = [], imageUrl } = payload;

    // Ensure creator is included in members
    const uniqueMemberIds = [...new Set([user.id, ...memberIds.map(Number)])];

    // Create the chat record
    const chat = await Chat.create(
      { type: 'group', title: name, imageUrl: imageUrl || null, createdBy: user.id },
      { transaction }
    );

    // Create chat members (creator is owner)
    await ChatMember.bulkCreate(
      uniqueMemberIds.map((uid) => ({
        chatId: chat.id,
        userId: uid,
        role: uid === user.id ? 'owner' : 'member'
      })),
      { transaction, ignoreDuplicates: true }
    );

    return Chat.findByPk(chat.id, {
      include: [{ model: User, as: 'members', attributes: ['id', 'username', 'avatarUrl', 'lastSeenAt'] }],
      transaction
    });
  });

/**
 * Update group name, description, or image.
 * @param {number} chatId
 * @param {{ name, description, imageUrl }} payload
 * @param {object} user
 */
exports.updateGroup = async (chatId, payload, user) => {
  const chat = await Chat.findByPk(chatId);
  if (!chat || chat.type !== 'group') throw new ApiError(404, 'Group not found.');

  // Only admin can update group if not the creator
  if (user.role?.name !== 'admin') {
    await assertGroupAdmin(chatId, user.id);
  }

  const updateData = {};
  if (payload.name) updateData.title = payload.name;
  if (payload.description !== undefined) updateData.description = payload.description;
  if (payload.imageUrl !== undefined) updateData.imageUrl = payload.imageUrl;

  await chat.update(updateData);
  return chat.reload();
};

/**
 * Delete a group (owner or admin only).
 * @param {number} chatId
 * @param {object} user
 */
exports.deleteGroup = async (chatId, user) => {
  const chat = await Chat.findByPk(chatId);
  if (!chat || chat.type !== 'group') throw new ApiError(404, 'Group not found.');

  if (user.role?.name !== 'admin') {
    const member = await ChatMember.findOne({ where: { chatId, userId: user.id } });
    if (!member || member.role !== 'owner') {
      throw new ApiError(403, 'Only the group owner can delete this group.');
    }
  }

  await chat.destroy(); // Cascades to ChatMember, Message, etc.
};

/**
 * Add new members to a group.
 * @param {number}   chatId
 * @param {number[]} memberIds
 * @param {object}   user
 */
exports.addMembers = async (chatId, memberIds, user) => {
  const chat = await Chat.findByPk(chatId);
  if (!chat || chat.type !== 'group') throw new ApiError(404, 'Group not found.');

  if (user.role?.name !== 'admin') {
    await assertGroupAdmin(chatId, user.id);
  }

  // Get existing members to avoid duplicates
  const existingMembers = await ChatMember.findAll({
    where: { chatId },
    attributes: ['userId']
  });
  const existingIds = new Set(existingMembers.map((m) => m.userId));

  const newIds = [...new Set(memberIds.map(Number))].filter((id) => !existingIds.has(id));
  if (newIds.length === 0) {
    throw new ApiError(422, 'All provided users are already members.');
  }

  await ChatMember.bulkCreate(
    newIds.map((uid) => ({ chatId, userId: uid, role: 'member' })),
    { ignoreDuplicates: true }
  );

  return Chat.findByPk(chatId, {
    include: [{ model: User, as: 'members', attributes: ['id', 'username', 'avatarUrl'] }]
  });
};

/**
 * Remove a member from a group (or self-leave).
 * @param {number} chatId
 * @param {number} targetUserId
 * @param {object} user - the requesting user
 */
exports.removeMember = async (chatId, targetUserId, user) => {
  const chat = await Chat.findByPk(chatId);
  if (!chat || chat.type !== 'group') throw new ApiError(404, 'Group not found.');

  const isSelf = user.id === Number(targetUserId);

  if (!isSelf && user.role?.name !== 'admin') {
    const requester = await ChatMember.findOne({ where: { chatId, userId: user.id } });
    const target = await ChatMember.findOne({ where: { chatId, userId: targetUserId } });

    if (!requester) throw new ApiError(403, 'You are not a member of this group.');

    // owner can remove anyone, admin can remove only members
    if (requester.role === 'owner') {
      // allowed
    } else if (requester.role === 'admin') {
      if (!target || target.role !== 'member') {
        throw new ApiError(403, 'Admins can only remove regular members.');
      }
    } else {
      throw new ApiError(403, 'You do not have permission to remove members.');
    }
  }

  await ChatMember.destroy({ where: { chatId, userId: targetUserId } });
};

/**
 * Promote a member to admin (owner only).
 */
exports.promoteMember = async (chatId, targetUserId, user) => {
  const chat = await Chat.findByPk(chatId);
  if (!chat || chat.type !== 'group') throw new ApiError(404, 'Group not found.');

  const requester = await ChatMember.findOne({ where: { chatId, userId: user.id } });
  if (!requester || requester.role !== 'owner') {
    throw new ApiError(403, 'Only the group owner can promote members.');
  }

  const target = await ChatMember.findOne({ where: { chatId, userId: targetUserId } });
  if (!target) throw new ApiError(404, 'User is not a member of this group.');
  if (target.role === 'admin') throw new ApiError(422, 'User is already an admin.');

  await target.update({ role: 'admin' });
  return target;
};

/**
 * Demote an admin back to member (owner only).
 */
exports.demoteMember = async (chatId, targetUserId, user) => {
  const chat = await Chat.findByPk(chatId);
  if (!chat || chat.type !== 'group') throw new ApiError(404, 'Group not found.');

  const requester = await ChatMember.findOne({ where: { chatId, userId: user.id } });
  if (!requester || requester.role !== 'owner') {
    throw new ApiError(403, 'Only the group owner can demote admins.');
  }

  const target = await ChatMember.findOne({ where: { chatId, userId: targetUserId } });
  if (!target) throw new ApiError(404, 'User is not a member of this group.');
  if (target.role !== 'admin') throw new ApiError(422, 'User is not an admin.');

  await target.update({ role: 'member' });
  return target;
};

/**
 * Get group details (membership check).
 */
exports.getGroup = async (chatId, user) => {
  const chat = await Chat.findByPk(chatId, {
    include: [
      {
        model: User,
        as: 'members',
        attributes: ['id', 'username', 'avatarUrl', 'lastSeenAt'],
        through: { attributes: ['role', 'createdAt'] }
      }
    ]
  });

  if (!chat || chat.type !== 'group') throw new ApiError(404, 'Group not found.');

  // Admins can see any group; others must be a member
  if (user.role?.name !== 'admin') {
    const isMember = chat.members.some((m) => m.id === user.id);
    if (!isMember) throw new ApiError(403, 'You are not a member of this group.');
  }

  const messageCount = await Message.count({ where: { chatId } });
  return { ...chat.toJSON(), messageCount };
};

/**
 * List all groups the user belongs to.
 */
exports.listUserGroups = async (user) => {
  const where = user.role?.name === 'admin'
    ? { type: 'group' }
    : { type: 'group', '$chatMembers.user_id$': user.id };

  return Chat.findAll({
    where,
    include: [
      { model: ChatMember, as: 'chatMembers', required: user.role?.name !== 'admin' },
      { model: User, as: 'members', attributes: ['id', 'username', 'avatarUrl'] }
    ],
    order: [['lastMessageAt', 'DESC'], ['createdAt', 'DESC']]
  });
};
