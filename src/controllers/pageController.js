const roomModel = require('../models/roomModel');

exports.showHome = async (req, res) => {
  const rooms = await roomModel.findRecent();

  res.render('home', {
    title: 'Join Chat',
    error: null,
    rooms,
    values: {
      username: '',
      room: ''
    }
  });
};

exports.showChat = (req, res) => {
  const username = String(req.query.username || '').trim();
  const room = String(req.query.room || '').trim();

  if (!username || !room) {
    return res.status(400).render('home', {
      title: 'Join Chat',
      error: 'Please enter both your name and a room name.',
      rooms: [],
      values: {
        username,
        room
      }
    });
  }

  return res.render('chat', {
    title: `${room} Chat`,
    username,
    room
  });
};
