/**
 * Message API Controller
 * Interacts with chatService.
 */
const chatService = require('../services/chatService');

exports.send = async (req, res) => {
  const message = await chatService.sendMessage(req.body, req.user);
  req.app.get('io')?.to(`chat:${message.chatId}`).emit('receive_message', message);
  res.status(201).json({ message });
};

exports.list = async (req, res) => {
  const { page, limit } = req.query;
  const messages = await chatService.listMessages(req.params.chatId, req.user, page, limit);
  res.json({ messages });
};

exports.update = async (req, res) => {
  const message = await chatService.updateMessage(req.params.id, req.body.body, req.user);
  req.app.get('io')?.to(`chat:${message.chatId}`).emit('message_edited', message);
  res.json({ message });
};

exports.remove = async (req, res) => {
  const forEveryone = req.query.forEveryone !== 'false';
  await chatService.deleteMessage(req.params.id, req.user, forEveryone);
  
  const io = req.app.get('io');
  if (io) {
    if (forEveryone) {
      io.emit('message_deleted', { id: Number(req.params.id) });
    } else {
      io.to(`user:${req.user.id}`).emit('message_deleted_local', { id: Number(req.params.id) });
    }
  }

  res.status(204).send();
};

exports.react = async (req, res) => {
  const { emoji } = req.body;
  const message = await chatService.reactToMessage(req.params.id, emoji, req.user);
  
  req.app.get('io')?.to(`chat:${message.chatId}`).emit('message_reaction', {
    messageId: message.id,
    chatId: message.chatId,
    reactions: message.reactions
  });

  res.json({ message });
};

exports.forward = async (req, res) => {
  const { toChatId } = req.body;
  const message = await chatService.forwardMessage(req.params.id, toChatId, req.user);
  req.app.get('io')?.to(`chat:${toChatId}`).emit('receive_message', message);
  res.status(201).json({ message });
};

exports.pin = async (req, res) => {
  const message = await chatService.pinMessage(req.params.id, req.user);
  
  req.app.get('io')?.to(`chat:${message.chatId}`).emit('message_pinned', {
    messageId: message.id,
    chatId: message.chatId,
    pinnedMessage: message
  });

  res.json({ message });
};

exports.createPoll = async (req, res) => {
  const message = await chatService.createPoll(req.body, req.user);
  req.app.get('io')?.to(`chat:${message.chatId}`).emit('receive_message', message);
  res.status(201).json({ message });
};

exports.votePoll = async (req, res) => {
  const message = await chatService.votePoll(req.body, req.user);
  req.app.get('io')?.to(`chat:${message.chatId}`).emit('poll_updated', message);
  res.json({ message });
};

exports.closePoll = async (req, res) => {
  const message = await chatService.closePoll(Number(req.params.id), req.user);
  req.app.get('io')?.to(`chat:${message.chatId}`).emit('poll_updated', message);
  res.json({ message });
};
