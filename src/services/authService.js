const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const dns = require('dns').promises;
const { Role, User, RefreshToken, UserSession } = require('../models');
const ApiError = require('../utils/apiError');
const { signAccessToken, signRefreshToken, verifyRefreshToken, hashToken, randomToken } = require('../utils/tokens');
const emailService = require('./emailService');

const disposableOrTestDomains = new Set([
  '10minutemail.com',
  'dispostable.com',
  'example.com',
  'example.net',
  'example.org',
  'fakeinbox.com',
  'guerrillamail.com',
  'mailinator.com',
  'sharklasers.com',
  'tempmail.com',
  'test.com',
  'throwawaymail.com',
  'trashmail.com',
  'yopmail.com'
]);

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const getEmailDomain = (email) => normalizeEmail(email).split('@')[1] || '';

const isTestOrDisposableEmail = (email) => {
  const domain = getEmailDomain(email);
  if (!domain) return true;
  if (disposableOrTestDomains.has(domain)) return true;

  const labels = domain.split('.');
  return labels.some(label => ['test', 'testing', 'example', 'fake', 'dummy', 'temp', 'temporary'].includes(label));
};

const toPublicUser = (userId) => User.findByPk(userId, {
  include: [{ model: Role, as: 'role' }]
});

const getAppBaseUrl = (req) => {
  const forwardedProto = String(req?.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto || req?.protocol || 'http';
  const host = req?.headers?.['x-forwarded-host'] || req?.get?.('host');
  if (host) return `${proto}://${host}`.replace(/\/$/, '');
  return String(process.env.APP_URL || 'http://localhost:7080').replace(/\/$/, '');
};

const assertEmailCanReceiveMail = async (email) => {
  if (isTestOrDisposableEmail(email)) {
    throw new ApiError(400, 'Registration using test, fake, or temporary emails is not allowed. Please use a real email address.');
  }

  const domain = getEmailDomain(email);
  try {
    const mxRecords = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, reject) => {
        setTimeout(() => reject(Object.assign(new Error('MX lookup timed out'), { code: 'ETIMEOUT' })), 5000);
      })
    ]);
    if (!mxRecords || mxRecords.length === 0) {
      throw Object.assign(new Error('No MX records found.'), { code: 'ENODATA' });
    }
  } catch (error) {
    if (error.code === 'ETIMEOUT' || error.code === 'ECONNREFUSED' || error.code === 'ESOCKETTIMEDOUT') {
      console.warn(`[Auth] MX lookup for ${domain} failed (${error.code}). Continuing signup.`);
      return;
    }
    throw new ApiError(400, 'The email domain cannot receive email. Please use a real email address.');
  }
};

const { isOfflineAuthTesting, requireEmailDelivery } = emailService;

const includeLocalAuthSecrets = () => (
  isOfflineAuthTesting()
  || (process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_OTP === 'true')
);

const sendSignupOtpOrThrow = async (email, username, otp) => {
  if (isOfflineAuthTesting()) {
    console.log(`[Auth] Testing OTP for ${email}: ${otp}`);
    return { delivered: false };
  }

  try {
    await emailService.sendOtp(email, username, otp);
    return { delivered: true };
  } catch (emailErr) {
    const message = emailErr.message || 'Unknown email error';
    if (message.includes('You can only send testing emails')) {
      throw new ApiError(400, 'Resend is in test sender mode. With onboarding@resend.dev, Resend can only send to your Resend account email. Verify a domain in Resend or use another real SMTP provider such as Gmail SMTP.');
    }
    if (/Google App Password|SMTP login/i.test(message)) {
      throw new ApiError(400, message);
    }
    throw new ApiError(400, `Verification email delivery failed: ${message}. Please make sure your email exists and can receive messages.`);
  }
};

const refreshExpiryDate = () => {
  const days = Number(process.env.REFRESH_TOKEN_DAYS || 7);
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
};

const buildAuthPayload = async (user, req) => {
  const tokenId = crypto.randomUUID();
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, tokenId);

  await RefreshToken.create({
    id: tokenId,
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
    expiresAt: refreshExpiryDate()
  });

  await UserSession.create({
    id: crypto.randomUUID(),
    userId: user.id,
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip
  });

  return { accessToken, refreshToken };
};

exports.signup = async (payload, req) => {
  const email = normalizeEmail(payload.email);
  if (requireEmailDelivery()) {
    await assertEmailCanReceiveMail(email);
  }

  const existingUser = await User.unscoped().findOne({
    where: {
      [Op.or]: [
        { email },
        { username: payload.username }
      ]
    }
  });

  if (existingUser) {
    const sameEmail = existingUser.email === email;
    const isPending = !existingUser.emailVerified || existingUser.status === 'pending_verification';
    if (sameEmail && isPending && existingUser.status !== 'blocked') {
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const otpHash = await bcrypt.hash(otp, 10);
      const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

      await existingUser.update({
        passwordHash: await bcrypt.hash(payload.password, 12),
        emailVerified: false,
        status: 'pending_verification',
        otpHash,
        otpExpiresAt,
        otpAttempts: 0,
        emailOtpHash: otpHash,
        emailOtpExpiresAt: otpExpiresAt
      });

      await sendSignupOtpOrThrow(email, existingUser.username, otp);

      return {
        user: await toPublicUser(existingUser.id),
        message: isOfflineAuthTesting()
          ? 'Signup successful. Enter the testing verification code shown on screen.'
          : 'Signup successful. Please enter the verification code sent to your email.',
        devOtp: includeLocalAuthSecrets() ? otp : undefined
      };
    }

    throw new ApiError(409, 'Email or username already exists.');
  }

  const userRole = await Role.findOrCreate({ where: { name: 'user' } });
  await Role.findOrCreate({ where: { name: 'admin' } });
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  
  const otpHash = await bcrypt.hash(otp, 10);
  const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  const user = await User.unscoped().create({
    roleId: userRole[0].id,
    username: payload.username,
    email,
    passwordHash: await bcrypt.hash(payload.password, 12),
    emailVerified: false,
    otpHash,
    otpExpiresAt,
    otpAttempts: 0,
    emailOtpHash: otpHash,
    emailOtpExpiresAt: otpExpiresAt,
    status: 'pending_verification'
  });

  // Keep the account even if SMTP is disabled; the UI shows the OTP locally.
  await sendSignupOtpOrThrow(email, payload.username, otp);

  return {
    user: await toPublicUser(user.id),
    message: isOfflineAuthTesting()
      ? 'Signup successful. Enter the testing verification code shown on screen.'
      : 'Signup successful. Please enter the verification code sent to your email.',
    devOtp: includeLocalAuthSecrets() ? otp : undefined
  };
};

exports.login = async ({ email, password }, req) => {
  const normalizedEmail = normalizeEmail(email);
  const user = await User.unscoped().findOne({
    where: { email: normalizedEmail },
    include: [{ model: Role, as: 'role' }]
  });

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new ApiError(423, 'Account temporarily locked. Try again later.');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    const failedLoginCount = user.failedLoginCount + 1;
    await user.update({
      failedLoginCount,
      lockedUntil: failedLoginCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null
    });
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.emailVerified || user.status === 'pending_verification') {
    throw new ApiError(403, 'Please verify your email before logging in.');
  }

  if (user.status === 'blocked') {
    throw new ApiError(403, 'Account is blocked.');
  }

  await user.update({ failedLoginCount: 0, lockedUntil: null });
  const tokens = await buildAuthPayload(user, req);

  return {
    user: await toPublicUser(user.id),
    tokens
  };
};

exports.refresh = async (refreshToken) => {
  if (!refreshToken) {
    throw new ApiError(401, 'Session expired or refresh token missing.');
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new ApiError(401, 'Invalid or expired refresh token.');
  }

  const savedToken = await RefreshToken.findOne({
    where: {
      id: payload.jti,
      tokenHash: hashToken(refreshToken),
      revokedAt: null,
      expiresAt: { [Op.gt]: new Date() }
    },
    include: [{ model: User, as: 'user', include: [{ model: Role, as: 'role' }] }]
  });

  if (!savedToken) {
    throw new ApiError(401, 'Invalid refresh token.');
  }

  return {
    accessToken: signAccessToken(savedToken.user)
  };
};

exports.logout = async (refreshToken) => {
  if (!refreshToken) {
    return;
  }

  await RefreshToken.update(
    { revokedAt: new Date() },
    { where: { tokenHash: hashToken(refreshToken), revokedAt: null } }
  );
};

exports.verifyEmail = async ({ email, otp }, req) => {
  const user = await User.unscoped().findOne({ where: { email: normalizeEmail(email) } });

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  // Enforce Max attempts lockout (5 attempts maximum)
  if (user.otpAttempts >= 5) {
    throw new ApiError(400, 'Maximum verification attempts exceeded. Please request a new verification code.');
  }

  // Verify expiry (5 minutes expiration)
  const otpExpiry = user.otpExpiresAt || user.emailOtpExpiresAt;
  if (!otpExpiry || otpExpiry < new Date()) {
    throw new ApiError(400, 'Verification code has expired. Please request a new code.');
  }

  const activeHash = user.otpHash || user.emailOtpHash;
  if (!activeHash) {
    throw new ApiError(400, 'No verification code requested or session invalid.');
  }

  const validOtp = await bcrypt.compare(otp, activeHash);

  if (!validOtp) {
    const attempts = user.otpAttempts + 1;
    await user.update({ otpAttempts: attempts });

    if (attempts >= 5) {
      throw new ApiError(400, 'Maximum verification attempts exceeded. Please request a new verification code.');
    }

    throw new ApiError(400, `Invalid verification code. ${5 - attempts} attempts remaining.`);
  }

  // Successful verification
  await user.update({
    emailVerified: true,
    status: 'active',
    emailVerifiedAt: new Date(),
    otpHash: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    emailOtpHash: null,
    emailOtpExpiresAt: null
  });

  // Call emailService (welcome email after successful verification)
  emailService.sendWelcome(user.email, user.username).catch(console.error);

  // Auto-login: generate session tokens
  const tokens = await buildAuthPayload(user, req);
  return { user: await toPublicUser(user.id), tokens };
};

exports.sendOtp = async ({ email }) => {
  const normalizedEmail = normalizeEmail(email);
  if (requireEmailDelivery()) {
    await assertEmailCanReceiveMail(normalizedEmail);
  }

  const user = await User.unscoped().findOne({ where: { email: normalizedEmail } });
  
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (user.emailVerified || user.status === 'active') {
    throw new ApiError(400, 'Email address is already verified.');
  }

  // Generate secure random 6-digit OTP
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  
  const otpHash = await bcrypt.hash(otp, 10);
  const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  // Update User OTP values and reset attempts
  await user.update({
    otpHash,
    otpExpiresAt,
    otpAttempts: 0,
    emailOtpHash: otpHash,
    emailOtpExpiresAt: otpExpiresAt
  });

  await sendSignupOtpOrThrow(user.email, user.username, otp);

  return {
    devOtp: includeLocalAuthSecrets() ? otp : undefined
  };
};

exports.forgotPassword = async ({ email }, req) => {
  const user = await User.unscoped().findOne({ where: { email: normalizeEmail(email) } });

  if (!user) {
    return {};
  }

  const resetToken = randomToken();
  await user.update({
    resetTokenHash: hashToken(resetToken),
    resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000)
  });

  if (isOfflineAuthTesting()) {
    console.log(`[Auth] Testing password reset token for ${user.email}: ${resetToken}`);
  } else {
    try {
      await emailService.sendPasswordReset(user.email, user.username, resetToken, getAppBaseUrl(req));
    } catch (emailErr) {
      const message = emailErr.message || 'Unknown email error';
      if (/Google App Password|SMTP login/i.test(message)) {
        throw new ApiError(400, message);
      }
      throw new ApiError(400, `Password reset email delivery failed: ${message}. Please try again.`);
    }
  }

  return {
    devResetToken: includeLocalAuthSecrets() ? resetToken : undefined
  };
};

exports.resetPassword = async ({ token, password }) => {
  const user = await User.unscoped().findOne({
    where: {
      resetTokenHash: hashToken(token),
      resetTokenExpiresAt: { [Op.gt]: new Date() }
    }
  });

  if (!user) {
    throw new ApiError(400, 'Invalid or expired reset token.');
  }

  await user.update({
    passwordHash: await bcrypt.hash(password, 12),
    resetTokenHash: null,
    resetTokenExpiresAt: null,
    failedLoginCount: 0,
    lockedUntil: null
  });
};
