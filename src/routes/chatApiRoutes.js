const express = require('express');
const chatController = require('../controllers/chatApiController');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authMiddleware');
const { createChatSchema } = require('../validators/chatValidators');

const router = express.Router();

router.use(authenticate);
router.post('/create', validate(createChatSchema), asyncHandler(chatController.create));
router.get('/list', asyncHandler(chatController.list));
router.get('/:id', asyncHandler(chatController.get));
router.post('/:id/archive', asyncHandler(chatController.archive));
router.delete('/:id', asyncHandler(chatController.remove));

module.exports = router;
