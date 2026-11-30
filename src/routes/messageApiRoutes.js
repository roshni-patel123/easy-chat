/**
 * Message API Routes
 */
const express = require('express');
const messageController = require('../controllers/messageApiController');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authMiddleware');
const { sendMessageSchema, updateMessageSchema, createPollSchema, votePollSchema } = require('../validators/chatValidators');

const router = express.Router();

router.use(authenticate);

router.post('/send', validate(sendMessageSchema), asyncHandler(messageController.send));
router.post('/poll', validate(createPollSchema), asyncHandler(messageController.createPoll));
router.post('/poll/vote', validate(votePollSchema), asyncHandler(messageController.votePoll));
router.post('/poll/:id/close', asyncHandler(messageController.closePoll));
router.get('/:chatId', asyncHandler(messageController.list));
router.put('/:id', validate(updateMessageSchema), asyncHandler(messageController.update));
router.delete('/:id', asyncHandler(messageController.remove));

// New routes for advanced features
router.post('/:id/react', asyncHandler(messageController.react));
router.post('/:id/forward', asyncHandler(messageController.forward));
router.post('/:id/pin', asyncHandler(messageController.pin));

module.exports = router;
