const { Server } = require('socket.io');
const crypto = require('crypto');
const roomModel = require('../models/roomModel');
const messageModel = require('../models/messageModel');
const { User, Role, UserSession } = require('../models');
const chatService = require('../services/chatService');
const { verifyAccessToken } = require('../utils/tokens');
const { corsOriginCheck } = require('../middlewares/security');

const buildPayload = (savedMessage) => ({
  id: savedMessage.id,
  username: savedMessage.username,
  message: savedMessage.message,
  createdAt: savedMessage.createdAt
});

exports.initializeSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: corsOriginCheck,
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token
        || socket.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        next();
        return;
      }

      const payload = verifyAccessToken(token);
      const user = await User.findByPk(payload.sub, {
        include: [{ model: Role, as: 'role' }]
      });

      if (user) {
        socket.user = user;
      }

      next();
    } catch (error) {
      next();
    }
  });

  io.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      socket.broadcast.emit('online', { userId: socket.user.id });
      
      UserSession.create({
        id: crypto.randomUUID?.() || `${Date.now()}-${socket.id}`,
        userId: socket.user.id,
        socketId: socket.id,
        userAgent: socket.handshake.headers['user-agent'],
        ipAddress: socket.handshake.address
      }).catch(console.error);

      // Keep user updated with unread notification counts on connect
      const { getUnreadCount } = require('../services/notificationService');
      getUnreadCount(socket.user.id).then(({ unreadCount }) => {
        socket.emit('unread_count', { unreadCount });
      }).catch(console.error);
    }

    socket.on('join_chat', async ({ chatId }) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        await chatService.assertChatAccess(chatId, socket.user);
        socket.join(`chat:${chatId}`);
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    socket.on('leave_chat', ({ chatId }) => {
      socket.leave(`chat:${chatId}`);
    });

    socket.on('send_message', async (payload) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        const message = await chatService.sendMessage(payload, socket.user);
        io.to(`chat:${message.chatId}`).emit('receive_message', message);
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    socket.on('create_poll', async (payload) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        const message = await chatService.createPoll(payload, socket.user);
        io.to(`chat:${message.chatId}`).emit('receive_message', message);
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    socket.on('vote_poll', async (payload) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        const message = await chatService.votePoll(payload, socket.user);
        io.to(`chat:${message.chatId}`).emit('poll_updated', message);
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    socket.on('close_poll', async ({ messageId }) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        const message = await chatService.closePoll(messageId, socket.user);
        io.to(`chat:${message.chatId}`).emit('poll_updated', message);
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    socket.on('typing', ({ chatId }) => {
      if (socket.user) {
        socket.to(`chat:${chatId}`).emit('typing', { 
          chatId, 
          userId: socket.user.id,
          username: socket.user.username 
        });
      }
    });

    socket.on('stop_typing', ({ chatId }) => {
      if (socket.user) {
        socket.to(`chat:${chatId}`).emit('stop_typing', { 
          chatId, 
          userId: socket.user.id 
        });
      }
    });

    socket.on('message_seen', async ({ chatId, messageId }) => {
      try {
        if (socket.user) {
          const { MessageRead } = require('../models');
          const now = new Date();
          await MessageRead.update(
            { seenAt: now, deliveredAt: now },
            { where: { messageId, userId: socket.user.id, seenAt: null } }
          );

          io.to(`chat:${chatId}`).emit('message_seen', { 
            chatId, 
            messageId, 
            userId: socket.user.id, 
            seenAt: now 
          });
        }
      } catch (err) {
        console.error(err);
      }
    });

    socket.on('message_delivered', async ({ chatId, messageId }) => {
      try {
        if (socket.user) {
          const { MessageRead } = require('../models');
          const now = new Date();
          await MessageRead.update(
            { deliveredAt: now },
            { where: { messageId, userId: socket.user.id, deliveredAt: null } }
          );

          io.to(`chat:${chatId}`).emit('message_delivered', { 
            chatId, 
            messageId, 
            userId: socket.user.id, 
            deliveredAt: now 
          });
        }
      } catch (err) {
        console.error(err);
      }
    });

    // Message Reaction Event
    socket.on('react_to_message', async ({ messageId, emoji }) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        const message = await chatService.reactToMessage(messageId, emoji, socket.user);
        
        io.to(`chat:${message.chatId}`).emit('message_reaction', {
          messageId: message.id,
          chatId: message.chatId,
          reactions: message.reactions
        });
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    // Message Forwarding Event
    socket.on('forward_message', async ({ messageId, toChatId }) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        const message = await chatService.forwardMessage(messageId, toChatId, socket.user);
        
        io.to(`chat:${toChatId}`).emit('receive_message', message);
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    // Group Management Real-time listeners
    socket.on('join_group', async ({ chatId }) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        await chatService.assertChatAccess(chatId, socket.user);
        socket.join(`chat:${chatId}`);
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    socket.on('leave_group', ({ chatId }) => {
      socket.leave(`chat:${chatId}`);
    });

    socket.on('group_message', async (payload) => {
      try {
        if (!socket.user) return socket.emit('errorMessage', 'Authentication required.');
        const message = await chatService.sendMessage(payload, socket.user);
        io.to(`chat:${message.chatId}`).emit('receive_message', message);
      } catch (error) {
        socket.emit('errorMessage', error.message);
      }
    });

    // Legacy EJS Support Rooms
    socket.on('joinRoom', async ({ username, room }) => {
      try {
        const cleanUsername = String(username || '').trim();
        const cleanRoom = String(room || '').trim();

        if (!cleanUsername || !cleanRoom) {
          socket.emit('errorMessage', 'Username and room are required.');
          return;
        }

        const roomRecord = await roomModel.findOrCreateByName(cleanRoom);
        socket.join(cleanRoom);
        socket.data.username = cleanUsername;
        socket.data.room = cleanRoom;
        socket.data.roomId = roomRecord.id;

        const history = await messageModel.findRecentByRoomId(roomRecord.id);
        socket.emit('messageHistory', history.map(buildPayload));
      } catch (error) {
        console.error('joinRoom error:', error);
        socket.emit('errorMessage', 'Unable to join the room. Please try again.');
      }
    });

    socket.on('chatMessage', async ({ username, room, message }) => {
      try {
        const cleanUsername = String(username || socket.data.username || '').trim();
        const cleanRoom = String(room || socket.data.room || '').trim();
        const cleanMessage = String(message || '').trim();

        if (!cleanUsername || !cleanRoom || !cleanMessage) {
          socket.emit('errorMessage', 'Message cannot be empty.');
          return;
        }

        const roomRecord = socket.data.roomId
          ? { id: socket.data.roomId }
          : await roomModel.findOrCreateByName(cleanRoom);

        const savedMessage = await messageModel.create({
          roomId: roomRecord.id,
          username: cleanUsername,
          message: cleanMessage
        });

        io.to(cleanRoom).emit('message', buildPayload(savedMessage));
      } catch (error) {
        console.error('chatMessage error:', error);
        socket.emit('errorMessage', 'Unable to send the message. Please try again.');
      }
    });

    socket.on('editMessage', async ({ id, message }) => {
      try {
        const cleanMessage = String(message || '').trim();

        if (!socket.data.username || !socket.data.room || !socket.data.roomId) {
          socket.emit('errorMessage', 'Please join the room again before editing.');
          return;
        }

        if (!id || !cleanMessage) {
          socket.emit('errorMessage', 'Edited message cannot be empty.');
          return;
        }

        const updatedMessage = await messageModel.updateOwnMessage({
          messageId: id,
          roomId: socket.data.roomId,
          username: socket.data.username,
          message: cleanMessage
        });

        if (!updatedMessage) {
          socket.emit('errorMessage', 'You can only edit your own messages.');
          return;
        }

        io.to(socket.data.room).emit('messageUpdated', buildPayload(updatedMessage));
      } catch (error) {
        console.error('editMessage error:', error);
        socket.emit('errorMessage', 'Unable to edit the message. Please try again.');
      }
    });

    socket.on('deleteMessage', async ({ id }) => {
      try {
        if (!socket.data.username || !socket.data.room || !socket.data.roomId) {
          socket.emit('errorMessage', 'Please join the room again before deleting.');
          return;
        }

        if (!id) {
          socket.emit('errorMessage', 'Please select a message to delete.');
          return;
        }

        const wasDeleted = await messageModel.deleteOwnMessage({
          messageId: id,
          roomId: socket.data.roomId,
          username: socket.data.username
        });

        if (!wasDeleted) {
          socket.emit('errorMessage', 'You can only delete your own messages.');
          return;
        }

        io.to(socket.data.room).emit('messageDeleted', { id });
      } catch (error) {
        console.error('deleteMessage error:', error);
        socket.emit('errorMessage', 'Unable to delete the message. Please try again.');
      }
    });

    socket.on('disconnect', () => {
      if (!socket.user) return;
      
      const now = new Date();
      User.update({ lastSeenAt: now }, { where: { id: socket.user.id } }).catch(console.error);
      
      UserSession.update(
        { revokedAt: now },
        { where: { socketId: socket.id } }
      ).catch(console.error);
      
      socket.broadcast.emit('offline', { userId: socket.user.id, lastSeenAt: now });
    });
  });

  return io;
};
