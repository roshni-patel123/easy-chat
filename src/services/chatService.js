/**
 * Chat Service
 * Core operations for direct and group message retrieval, forwarding, reactions, and room archiving.
 */
const { Op } = require('sequelize');
const { Chat, ChatMember, Message, MessageRead, User, Notification, sequelize } = require('../models');
const ApiError = require('../utils/apiError');

exports.assertChatAccess = async (chatId, user) => {
  const member = await ChatMember.findOne({ where: { chatId, userId: user.id } });
  if (!member) throw new ApiError(403, 'You do not have access to this chat.');
  return Chat.findByPk(chatId);
};

exports.createChat = async ({ type, title, memberIds }, user) => {
  const uniqueMemberIds = [...new Set([user.id, ...memberIds.map(Number)])];

  if (type === 'direct') {
    if (uniqueMemberIds.length !== 2) {
      throw new ApiError(422, 'Direct chat must contain exactly two users.');
    }

    const friendId = uniqueMemberIds.find(id => id !== user.id);

    // Look for existing direct chat room between user and friend
    const userChats = await ChatMember.findAll({
      where: { userId: user.id },
      attributes: ['chatId'],
      include: [{ model: Chat, as: 'chat', where: { type: 'direct' } }]
    });

    const userChatIds = userChats.map(m => m.chatId);

    if (userChatIds.length > 0) {
      const existingDirectMember = await ChatMember.findOne({
        where: {
          chatId: userChatIds,
          userId: friendId
        }
      });

      if (existingDirectMember) {
        // Return existing direct chat room combined history
        return Chat.findByPk(existingDirectMember.chatId, {
          include: [{ model: User, as: 'members', attributes: ['id', 'username', 'email', 'avatarUrl', 'publicKey', 'e2eeEnabled'] }]
        });
      }
    }
  }

  // If no existing direct chat (or if creating a group), proceed with creation
  return sequelize.transaction(async (transaction) => {
    const chat = await Chat.create({
      type,
      title: type === 'group' ? title : null,
      createdBy: user.id
    }, { transaction });

    await ChatMember.bulkCreate(uniqueMemberIds.map((userId) => ({
      chatId: chat.id,
      userId,
      role: userId === user.id ? 'owner' : 'member'
    })), { transaction });

    return Chat.findByPk(chat.id, {
      include: [{ model: User, as: 'members', attributes: ['id', 'username', 'email', 'avatarUrl', 'publicKey', 'e2eeEnabled'] }],
      transaction
    });
  });
};

exports.listChats = async (user) => {
  // Find all chatId memberships for this user first
  const memberships = await ChatMember.findAll({
    where: { userId: user.id },
    attributes: ['chatId']
  });
  const chatIds = memberships.map(m => m.chatId);

  if (chatIds.length === 0) return [];

  return Chat.findAll({
    where: { id: chatIds },
    include: [
      { model: ChatMember, as: 'chatMembers' },
      { model: User, as: 'members', attributes: ['id', 'username', 'email', 'avatarUrl', 'lastSeenAt', 'publicKey', 'e2eeEnabled'] }
    ],
    order: [['lastMessageAt', 'DESC'], ['createdAt', 'DESC']]
  });
};

exports.getChat = async (chatId, user) => {
  await exports.assertChatAccess(chatId, user);
  return Chat.findByPk(chatId, {
    include: [
      { model: ChatMember, as: 'chatMembers' },
      { model: User, as: 'members', attributes: ['id', 'username', 'email', 'avatarUrl', 'lastSeenAt', 'publicKey', 'e2eeEnabled'] }
    ]
  });
};

exports.deleteChat = async (chatId, user) => {
  const chat = await exports.assertChatAccess(chatId, user);
  if (chat.createdBy !== user.id && user.role?.name !== 'admin') {
    throw new ApiError(403, 'Only chat owner or admin can delete this chat.');
  }
  await chat.destroy();
};

exports.sendMessage = async (payload, user) => sequelize.transaction(async (transaction) => {
  await exports.assertChatAccess(payload.chatId, user);
  const message = await Message.create({
    chatId: payload.chatId,
    senderId: user.id,
    type: payload.type || 'text',
    body: payload.body || null,
    mediaUrl: payload.mediaUrl || null,
    metadata: payload.metadata || null,
    replyToMessageId: payload.replyToMessageId || null
  }, { transaction });

  await Chat.update({ lastMessageAt: new Date() }, { where: { id: payload.chatId }, transaction });

  const members = await ChatMember.findAll({ where: { chatId: payload.chatId }, transaction });
  await MessageRead.bulkCreate(members.map((member) => ({
    messageId: message.id,
    userId: member.userId,
    deliveredAt: member.userId === user.id ? new Date() : null,
    seenAt: member.userId === user.id ? new Date() : null
  })), { transaction });

  await Notification.bulkCreate(
    members
      .filter((member) => member.userId !== user.id)
      .map((member) => {
        const isE2ee = Boolean(payload.metadata?.e2ee);
        return {
          userId: member.userId,
          type: 'message',
          title: payload.type === 'poll' ? 'New poll' : 'New message',
          body: isE2ee
            ? '🔐 Encrypted message'
            : (payload.type === 'poll'
              ? (payload.body || 'Created a poll')
              : (payload.body || 'New attachment')),
          payload: { chatId: payload.chatId, messageId: message.id, e2ee: isE2ee }
        };
      }),
    { transaction }
  );

  return Message.findByPk(message.id, {
    include: [
      { model: User, as: 'sender', attributes: ['id', 'username', 'avatarUrl'] },
      { model: Message, as: 'replyTo', include: [{ model: User, as: 'sender', attributes: ['id', 'username'] }] },
      { model: MessageRead, as: 'statusReads', attributes: ['userId', 'deliveredAt', 'seenAt'] }
    ],
    transaction
  });
});

exports.listMessages = async (chatId, user, page = 1, limit = 30) => {
  await exports.assertChatAccess(chatId, user);
  const safeLimit = Math.min(Number(limit) || 30, 100);
  const offset = (Math.max(Number(page) || 1, 1) - 1) * safeLimit;

  return Message.findAll({
    where: { 
      chatId,
      deletedForEveryoneAt: null // Filter out globally deleted messages
    },
    include: [
      { model: User, as: 'sender', attributes: ['id', 'username', 'avatarUrl'] },
      { model: Message, as: 'replyTo', include: [{ model: User, as: 'sender', attributes: ['id', 'username'] }] },
      {
        model: MessageRead,
        as: 'reads',
        where: { userId: user.id },
        attributes: [],
        required: true // Inner join ensures only messages NOT locally deleted are fetched
      },
      {
        model: MessageRead,
        as: 'statusReads',
        attributes: ['userId', 'deliveredAt', 'seenAt']
      }
    ],
    order: [['createdAt', 'DESC']],
    limit: safeLimit,
    offset
  });
};

exports.updateMessage = async (messageId, body, user) => {
  const message = await Message.findByPk(messageId);
  if (!message) throw new ApiError(404, 'Message not found.');
  if (message.senderId !== user.id && user.role?.name !== 'admin') throw new ApiError(403, 'Cannot edit this message.');
  await message.update({ body, editedAt: new Date() });
  return message;
};

exports.deleteMessage = async (messageId, user, forEveryone = true) => {
  const message = await Message.findByPk(messageId);
  if (!message) throw new ApiError(404, 'Message not found.');

  if (forEveryone) {
    if (message.senderId !== user.id && user.role?.name !== 'admin') throw new ApiError(403, 'Cannot delete this message.');
    await message.update({ deletedForEveryoneAt: new Date(), body: null, mediaUrl: null });
    return;
  }

  await MessageRead.destroy({ where: { messageId, userId: user.id } });
};

exports.searchUsers = async (query, currentUserId) => User.findAll({
  where: {
    id: { [Op.ne]: currentUserId },
    status: { [Op.ne]: 'blocked' },
    [Op.or]: [
      { username: { [Op.like]: `%${query}%` } },
      { email: { [Op.like]: `%${query}%` } }
    ]
  },
  attributes: ['id', 'username', 'email', 'avatarUrl', 'lastSeenAt'],
  limit: 20
});

/**
 * Toggle emoji reaction on a message.
 */
exports.reactToMessage = async (messageId, emoji, user) => {
  const message = await Message.findByPk(messageId);
  if (!message) throw new ApiError(404, 'Message not found.');
  await exports.assertChatAccess(message.chatId, user);

  let currentReactions = message.reactions || {};
  if (typeof currentReactions === 'string') {
    try {
      currentReactions = JSON.parse(currentReactions);
    } catch (e) {
      currentReactions = {};
    }
  }

  if (currentReactions[user.id] === emoji) {
    // Toggle off
    delete currentReactions[user.id];
  } else {
    // Set/update reaction
    currentReactions[user.id] = emoji;
  }

  // Force Sequelize to detect JSON update
  await message.update({ reactions: null });
  await message.update({ reactions: currentReactions });

  return Message.findByPk(messageId, {
    include: [{ model: User, as: 'sender', attributes: ['id', 'username', 'avatarUrl'] }]
  });
};

/**
 * Forward message to another chat room.
 */
exports.forwardMessage = async (messageId, toChatId, user) => {
  const original = await Message.findByPk(messageId);
  if (!original) throw new ApiError(404, 'Original message not found.');
  
  await exports.assertChatAccess(original.chatId, user);
  await exports.assertChatAccess(toChatId, user);

  // Send duplicated message in target chat
  const forwardedMessage = await exports.sendMessage({
    chatId: toChatId,
    type: original.type,
    body: original.body,
    mediaUrl: original.mediaUrl,
    metadata: { forwarded: true, forwardedFrom: original.id }
  }, user);

  return forwardedMessage;
};

/**
 * Pin or unpin a message within a chat room.
 */
exports.pinMessage = async (messageId, user) => {
  const message = await Message.findByPk(messageId);
  if (!message) throw new ApiError(404, 'Message not found.');
  await exports.assertChatAccess(message.chatId, user);

  let currentMeta = message.metadata || {};
  if (typeof currentMeta === 'string') {
    try {
      currentMeta = JSON.parse(currentMeta);
    } catch (e) {
      currentMeta = {};
    }
  }

  if (currentMeta.pinned) {
    // Unpin
    delete currentMeta.pinned;
    delete currentMeta.pinnedBy;
    delete currentMeta.pinnedAt;
  } else {
    // Pin
    currentMeta.pinned = true;
    currentMeta.pinnedBy = user.id;
    currentMeta.pinnedAt = new Date();
  }

  await message.update({ metadata: null });
  await message.update({ metadata: currentMeta });

  return message;
};

/**
 * Archive or unarchive a chat room for a specific user.
 */
exports.archiveChat = async (chatId, user, isArchived = true) => {
  const member = await ChatMember.findOne({ where: { chatId, userId: user.id } });
  if (!member) throw new ApiError(404, 'Chat membership not found.');
  await member.update({ archivedAt: isArchived ? new Date() : null });
  return member;
};

function parseMessageMetadata(message) {
  let meta = message.metadata || {};
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta);
    } catch (e) {
      meta = {};
    }
  }
  return meta && typeof meta === 'object' ? meta : {};
}

function hydrateMessage(messageId, transaction) {
  return Message.findByPk(messageId, {
    include: [
      { model: User, as: 'sender', attributes: ['id', 'username', 'avatarUrl'] },
      { model: Message, as: 'replyTo', include: [{ model: User, as: 'sender', attributes: ['id', 'username'] }] },
      { model: MessageRead, as: 'statusReads', attributes: ['userId', 'deliveredAt', 'seenAt'] }
    ],
    transaction
  });
}

/**
 * Create a WhatsApp-style poll message.
 */
exports.createPoll = async ({ chatId, question, options, allowMultiple = false, replyToMessageId = null }, user) => {
  const cleanQuestion = String(question || '').trim();
  const cleanOptions = [...new Set((options || []).map((opt) => String(opt || '').trim()).filter(Boolean))];

  if (!cleanQuestion) throw new ApiError(422, 'Poll question is required.');
  if (cleanOptions.length < 2) throw new ApiError(422, 'Add at least 2 unique poll options.');
  if (cleanOptions.length > 12) throw new ApiError(422, 'Polls support up to 12 options.');

  const pollOptions = cleanOptions.map((text, index) => ({
    id: `opt_${Date.now()}_${index}`,
    text,
    votes: []
  }));

  return exports.sendMessage({
    chatId,
    type: 'poll',
    body: cleanQuestion,
    replyToMessageId,
    metadata: {
      poll: {
        question: cleanQuestion,
        options: pollOptions,
        allowMultiple: Boolean(allowMultiple),
        closed: false,
        createdBy: user.id,
        totalVotes: 0
      }
    }
  }, user);
};

/**
 * Vote on a poll option (single or multi-select).
 */
exports.votePoll = async ({ messageId, optionIds }, user) => {
  const message = await Message.findByPk(messageId);
  if (!message) throw new ApiError(404, 'Poll not found.');
  if (message.type !== 'poll') throw new ApiError(422, 'This message is not a poll.');
  await exports.assertChatAccess(message.chatId, user);

  const meta = parseMessageMetadata(message);
  const poll = meta.poll;
  if (!poll || !Array.isArray(poll.options)) throw new ApiError(422, 'Invalid poll data.');
  if (poll.closed) throw new ApiError(422, 'This poll is closed.');

  const selected = [...new Set((optionIds || []).map(String))];
  if (!selected.length) throw new ApiError(422, 'Select at least one option.');
  if (!poll.allowMultiple && selected.length > 1) {
    throw new ApiError(422, 'This poll allows only one choice.');
  }

  const validIds = new Set(poll.options.map((opt) => opt.id));
  if (selected.some((id) => !validIds.has(id))) {
    throw new ApiError(422, 'Invalid poll option selected.');
  }

  // Remove previous votes by this user, then apply new selection
  poll.options = poll.options.map((opt) => ({
    ...opt,
    votes: (opt.votes || []).filter((uid) => Number(uid) !== Number(user.id))
  }));

  selected.forEach((optionId) => {
    const option = poll.options.find((opt) => opt.id === optionId);
    if (option) option.votes.push(user.id);
  });

  poll.totalVotes = poll.options.reduce((sum, opt) => sum + (opt.votes?.length || 0), 0);
  meta.poll = poll;

  await message.update({ metadata: null });
  await message.update({ metadata: meta });

  return hydrateMessage(message.id);
};

/**
 * Close a poll (creator or admin only).
 */
exports.closePoll = async (messageId, user) => {
  const message = await Message.findByPk(messageId);
  if (!message) throw new ApiError(404, 'Poll not found.');
  if (message.type !== 'poll') throw new ApiError(422, 'This message is not a poll.');
  await exports.assertChatAccess(message.chatId, user);

  if (message.senderId !== user.id && user.role?.name !== 'admin') {
    throw new ApiError(403, 'Only the poll creator can close this poll.');
  }

  const meta = parseMessageMetadata(message);
  if (!meta.poll) throw new ApiError(422, 'Invalid poll data.');
  meta.poll.closed = true;
  meta.poll.closedAt = new Date();
  meta.poll.closedBy = user.id;

  await message.update({ metadata: null });
  await message.update({ metadata: meta });

  return hydrateMessage(message.id);
};
