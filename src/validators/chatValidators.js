const Joi = require('joi');

exports.createChatSchema = Joi.object({
  type: Joi.string().valid('direct', 'group').required(),
  title: Joi.when('type', {
    is: 'group',
    then: Joi.string().min(2).max(120).required(),
    otherwise: Joi.string().max(120).optional()
  }),
  memberIds: Joi.array().items(Joi.number().integer().positive()).min(1).required()
});

exports.sendMessageSchema = Joi.object({
  chatId: Joi.number().integer().positive().required(),
  type: Joi.string().valid('text', 'image', 'video', 'audio', 'file', 'emoji', 'gif', 'poll').default('text'),
  body: Joi.string().allow('', null),
  mediaUrl: Joi.string().allow('', null),
  replyToMessageId: Joi.number().integer().positive().allow(null),
  metadata: Joi.object().unknown(true).optional()
});

exports.updateMessageSchema = Joi.object({
  body: Joi.string().min(1).required()
});

exports.createPollSchema = Joi.object({
  chatId: Joi.number().integer().positive().required(),
  question: Joi.string().trim().min(1).max(240).required(),
  options: Joi.array().items(Joi.string().trim().min(1).max(100)).min(2).max(12).required(),
  allowMultiple: Joi.boolean().default(false),
  replyToMessageId: Joi.number().integer().positive().allow(null)
});

exports.votePollSchema = Joi.object({
  messageId: Joi.number().integer().positive().required(),
  optionIds: Joi.array().items(Joi.string().trim().min(1).max(40)).min(1).max(12).required()
});
