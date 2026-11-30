/**
 * Group Routes
 */
const express = require('express');
const groupController = require('../controllers/groupController');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authMiddleware');
const { createGroupSchema, updateGroupSchema, addMembersSchema } = require('../validators/groupValidators');

const router = express.Router();

router.use(authenticate);

router.get('/', asyncHandler(groupController.list));
router.post('/create', validate(createGroupSchema), asyncHandler(groupController.create));
router.get('/:id', asyncHandler(groupController.get));
router.put('/:id', validate(updateGroupSchema), asyncHandler(groupController.update));
router.delete('/:id', asyncHandler(groupController.remove));

// Member management
router.post('/:id/members', validate(addMembersSchema), asyncHandler(groupController.addMembers));
router.delete('/:id/members/:userId', asyncHandler(groupController.removeMember));
router.put('/:id/members/:userId/promote', asyncHandler(groupController.promote));
router.put('/:id/members/:userId/demote', asyncHandler(groupController.demote));

module.exports = router;
