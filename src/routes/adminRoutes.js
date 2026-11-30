/**
 * Admin Routes
 */
const express = require('express');
const adminController = require('../controllers/adminController');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate, requireAdmin } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get('/analytics', asyncHandler(adminController.analytics));
router.get('/users', asyncHandler(adminController.users));
router.get('/chats', asyncHandler(adminController.chats));
router.get('/reports', asyncHandler(adminController.reports));
router.get('/sessions', asyncHandler(adminController.sessions));

router.delete('/user/:id', asyncHandler(adminController.deleteUser));
router.post('/user/:id/block', asyncHandler(adminController.blockUser));
router.post('/user/:id/unblock', asyncHandler(adminController.unblockUser));
router.delete('/chat/:id', asyncHandler(adminController.deleteChat));

router.put('/reports/:id', asyncHandler(adminController.updateReport));
router.post('/announcement', asyncHandler(adminController.sendAnnouncement));

module.exports = router;
