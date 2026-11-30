const Joi = require('joi');

exports.createGroupSchema = Joi.object({
  name: Joi.string().min(2).max(120).required().messages({
    'string.min': 'Group name must be at least 2 characters.',
    'string.max': 'Group name cannot exceed 120 characters.',
    'any.required': 'Group name is required.'
  }),
  description: Joi.string().max(500).optional().allow(''),
  memberIds: Joi.array().items(Joi.number().integer().positive()).min(1).required().messages({
    'array.min': 'Please add at least 1 other member.',
    'any.required': 'Member list is required.'
  }),
  imageUrl: Joi.string().uri().optional().allow('')
});

exports.updateGroupSchema = Joi.object({
  name: Joi.string().min(2).max(120).optional(),
  description: Joi.string().max(500).optional().allow(''),
  imageUrl: Joi.string().uri().optional().allow('')
}).min(1);

exports.addMembersSchema = Joi.object({
  memberIds: Joi.array().items(Joi.number().integer().positive()).min(1).required().messages({
    'array.min': 'Please provide at least 1 user to add.',
    'any.required': 'memberIds is required.'
  })
});
