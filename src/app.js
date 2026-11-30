const path = require('path');
const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const cookieParser = require('cookie-parser');
const pageRoutes = require('./routes/pageRoutes');
const gifRoutes = require('./routes/gifRoutes');
const emojiRoutes = require('./routes/emojiRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const chatApiRoutes = require('./routes/chatApiRoutes');
const messageApiRoutes = require('./routes/messageApiRoutes');
const groupRoutes = require('./routes/groupRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const { helmetMiddleware, corsMiddleware, apiRateLimiter } = require('./middlewares/security');
const { errorHandler } = require('./middlewares/errorHandler');

const app = express();

// Trust first proxy (e.g. ngrok) to allow rate limiter to identify client IP correctly
app.set('trust proxy', 1);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('layout', 'layouts/main');

app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(apiRateLimiter);
app.use(expressLayouts);
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use('/auth', authRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/chat', chatApiRoutes);
app.use('/api/messages', messageApiRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/gifs', gifRoutes);
app.use('/api/emojis', emojiRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/', pageRoutes);

app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({
      message: 'API route not found.'
    });
  }

  res.status(404).render('404', {
    title: 'Page not found'
  });
});

app.use(errorHandler);

module.exports = app;
// Reload trigger
