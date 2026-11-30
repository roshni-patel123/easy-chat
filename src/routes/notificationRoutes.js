/**
 * Notification Routes
 */
const express = require('express');
const notificationController = require('../controllers/notificationController');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', asyncHandler(notificationController.list));
router.get('/unread-count', asyncHandler(notificationController.unreadCount));
router.put('/read-all', asyncHandler(notificationController.markAllRead));
router.put('/:id', asyncHandler(notificationController.markRead));
router.delete('/:id', asyncHandler(notificationController.remove));

module.exports = router;
