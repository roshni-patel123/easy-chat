const sequelize = require('../config/sequelize');
const Role = require('./sequelize/Role');
const User = require('./sequelize/User');
const Chat = require('./sequelize/Chat');
const ChatMember = require('./sequelize/ChatMember');
const Message = require('./sequelize/Message');
const MessageRead = require('./sequelize/MessageRead');
const Notification = require('./sequelize/Notification');
const RefreshToken = require('./sequelize/RefreshToken');
const BlockedUser = require('./sequelize/BlockedUser');
const UserSession = require('./sequelize/UserSession');
const Report = require('./sequelize/Report');
const ContactNickname = require('./sequelize/ContactNickname');

Role.hasMany(User, { foreignKey: 'roleId', as: 'users' });
User.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });

User.hasMany(Chat, { foreignKey: 'createdBy', as: 'createdChats' });
Chat.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });

Chat.belongsToMany(User, { through: ChatMember, foreignKey: 'chatId', otherKey: 'userId', as: 'members' });
User.belongsToMany(Chat, { through: ChatMember, foreignKey: 'userId', otherKey: 'chatId', as: 'chats' });
Chat.hasMany(ChatMember, { foreignKey: 'chatId', as: 'chatMembers' });
ChatMember.belongsTo(Chat, { foreignKey: 'chatId', as: 'chat' });
ChatMember.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Chat.hasMany(Message, { foreignKey: 'chatId', as: 'messages' });
Message.belongsTo(Chat, { foreignKey: 'chatId', as: 'chat' });
Message.belongsTo(User, { foreignKey: 'senderId', as: 'sender' });
Message.belongsTo(Message, { foreignKey: 'replyToMessageId', as: 'replyTo' });

Message.hasMany(MessageRead, { foreignKey: 'messageId', as: 'reads' });
Message.hasMany(MessageRead, { foreignKey: 'messageId', as: 'statusReads' });
MessageRead.belongsTo(Message, { foreignKey: 'messageId', as: 'message' });
MessageRead.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(RefreshToken, { foreignKey: 'userId', as: 'refreshTokens' });
RefreshToken.belongsTo(User, { foreignKey: 'userId', as: 'user' });
User.hasMany(UserSession, { foreignKey: 'userId', as: 'sessions' });
UserSession.belongsTo(User, { foreignKey: 'userId', as: 'user' });

BlockedUser.belongsTo(User, { foreignKey: 'blockerId', as: 'blocker' });
BlockedUser.belongsTo(User, { foreignKey: 'blockedId', as: 'blocked' });
Report.belongsTo(User, { foreignKey: 'reporterId', as: 'reporter' });
Report.belongsTo(User, { foreignKey: 'reportedUserId', as: 'reportedUser' });
Report.belongsTo(Chat, { foreignKey: 'chatId', as: 'chat' });
Report.belongsTo(Message, { foreignKey: 'messageId', as: 'message' });

User.hasMany(ContactNickname, { foreignKey: 'userId', as: 'contactNicknames' });
ContactNickname.belongsTo(User, { foreignKey: 'userId', as: 'user' });
ContactNickname.belongsTo(User, { foreignKey: 'contactId', as: 'contact' });

module.exports = {
  sequelize,
  Role,
  User,
  Chat,
  ChatMember,
  Message,
  MessageRead,
  Notification,
  RefreshToken,
  BlockedUser,
  UserSession,
  Report,
  ContactNickname
};
