const path = require('path');
const express = require('express');

const router = express.Router();
const spaIndex = path.join(__dirname, '..', '..', 'public', 'index.html');

const sendSpa = (req, res) => {
  res.sendFile(spaIndex);
};

// Root route serves the premium glassmorphic SPA
router.get('/', sendSpa);
router.get('/reset-password', sendSpa);

module.exports = router;
