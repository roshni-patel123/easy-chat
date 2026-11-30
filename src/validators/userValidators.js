const Joi = require('joi');

exports.updateProfileSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(30).optional(),
  bio: Joi.string().max(280).optional().allow(''),
  avatarUrl: Joi.string().uri().optional().allow(''),
  publicKey: Joi.string().max(8000).optional().allow(null, ''),
  e2eeEnabled: Joi.boolean().optional()
}).min(1);

exports.publishE2eeKeySchema = Joi.object({
  publicKey: Joi.string().min(40).max(8000).required(),
  e2eeEnabled: Joi.boolean().default(true)
});

exports.reportSchema = Joi.object({
  reportedUserId: Joi.number().integer().positive().optional(),
  chatId: Joi.number().integer().positive().optional(),
  messageId: Joi.number().integer().positive().optional(),
  reason: Joi.string().min(5).max(240).required().messages({
    'string.min': 'Reason must be at least 5 characters.',
    'string.max': 'Reason cannot exceed 240 characters.',
    'any.required': 'Reason is required.'
  })
}).or('reportedUserId', 'chatId', 'messageId').messages({
  'object.missing': 'Provide at least one of: reportedUserId, chatId, or messageId.'
});
