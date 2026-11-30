const chatService = require('../services/chatService');

exports.create = async (req, res) => {
  const chat = await chatService.createChat(req.body, req.user);
  res.status(201).json({ chat });
};

exports.list = async (req, res) => {
  res.json({ chats: await chatService.listChats(req.user) });
};

exports.get = async (req, res) => {
  res.json({ chat: await chatService.getChat(req.params.id, req.user) });
};

exports.remove = async (req, res) => {
  await chatService.deleteChat(req.params.id, req.user);
  res.status(204).send();
};

exports.archive = async (req, res) => {
  const { isArchived } = req.body;
  const member = await chatService.archiveChat(req.params.id, req.user, isArchived !== false);
  res.json({ message: isArchived !== false ? 'Chat archived.' : 'Chat unarchived.', member });
};

