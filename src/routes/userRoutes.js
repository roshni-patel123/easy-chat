/**
 * User Routes
 */
const express = require('express');
const userController = require('../controllers/userController');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authMiddleware');
const { updateProfileSchema, reportSchema, publishE2eeKeySchema } = require('../validators/userValidators');

const router = express.Router();

router.use(authenticate);

router.get('/profile', asyncHandler(userController.profile));
router.put('/profile', validate(updateProfileSchema), asyncHandler(userController.updateProfile));
router.post('/e2ee/public-key', validate(publishE2eeKeySchema), asyncHandler(userController.publishE2eeKey));
router.get('/search', asyncHandler(userController.search));
router.get('/blocked', asyncHandler(userController.blockedList));
router.post('/block/:id', asyncHandler(userController.blockUser));
router.delete('/block/:id', asyncHandler(userController.unblockUser));
router.post('/report', validate(reportSchema), asyncHandler(userController.reportUser));
router.get('/nicknames', asyncHandler(userController.getNicknames));
router.post('/nickname', asyncHandler(userController.setNickname));
router.get('/:id', asyncHandler(userController.getUser));

module.exports = router;
