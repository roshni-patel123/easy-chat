const express = require('express');
const emojiController = require('../controllers/emojiController');

const router = express.Router();

router.get('/', emojiController.listEmojis);

module.exports = router;
