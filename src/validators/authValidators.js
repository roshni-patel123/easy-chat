const Joi = require('joi');

exports.signupSchema = Joi.object({
  username: Joi.string().trim().alphanum().min(3).max(30).required(),
  email: Joi.string().trim().lowercase().email().max(191).required(),
  password: Joi.string().min(6).required().messages({
    'string.min': 'Password must be at least 6 characters long.'
  })
});

exports.loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required()
});

exports.refreshSchema = Joi.object({
  refreshToken: Joi.string().optional()
});

exports.verifyEmailSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  otp: Joi.string().trim().length(6).required()
});

exports.verifyOtpSchema = exports.verifyEmailSchema;

exports.sendOtpSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required()
});

exports.forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required()
});

exports.resetPasswordSchema = Joi.object({
  token: Joi.string().required(),
  password: Joi.string().min(6).required().messages({
    'string.min': 'Password must be at least 6 characters long.'
  })
});
