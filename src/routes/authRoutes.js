const express = require('express');
const authController = require('../controllers/authController');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { authRateLimiter } = require('../middlewares/security');
const schemas = require('../validators/authValidators');

const router = express.Router();

router.post('/signup', authRateLimiter, validate(schemas.signupSchema), asyncHandler(authController.signup));
router.post('/login', authRateLimiter, validate(schemas.loginSchema), asyncHandler(authController.login));
router.post('/refresh', validate(schemas.refreshSchema), asyncHandler(authController.refresh));
router.post('/logout', asyncHandler(authController.logout));
router.post('/verify-email', authRateLimiter, validate(schemas.verifyEmailSchema), asyncHandler(authController.verifyEmail));
router.post('/verify-otp', authRateLimiter, validate(schemas.verifyOtpSchema), asyncHandler(authController.verifyOtp));
router.post('/send-otp', authRateLimiter, validate(schemas.sendOtpSchema), asyncHandler(authController.sendOtp));
router.post('/forgot-password', authRateLimiter, validate(schemas.forgotPasswordSchema), asyncHandler(authController.forgotPassword));
router.post('/reset-password', authRateLimiter, validate(schemas.resetPasswordSchema), asyncHandler(authController.resetPassword));

module.exports = router;
