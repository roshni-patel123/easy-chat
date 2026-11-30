const express = require('express');
const gifController = require('../controllers/gifController');

const router = express.Router();

router.get('/', gifController.listGifs);

module.exports = router;
