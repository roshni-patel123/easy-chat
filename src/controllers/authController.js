const authService = require('../services/authService');

const getCookieOptions = (req) => {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const isSecure = req.secure || forwardedProto === 'https';
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/'
  };
};

const setAuthCookies = (req, res, tokens) => {
  const options = getCookieOptions(req);
  res.cookie('accessToken', tokens.accessToken, {
    ...options,
    maxAge: 15 * 60 * 1000
  });
  res.cookie('refreshToken', tokens.refreshToken, {
    ...options,
    maxAge: Number(process.env.REFRESH_TOKEN_DAYS || 7) * 24 * 60 * 60 * 1000
  });
};

exports.signup = async (req, res) => {
  const result = await authService.signup(req.body, req);
  if (result.tokens) {
    setAuthCookies(req, res, result.tokens);
  }
  res.status(201).json(result);
};

exports.login = async (req, res) => {
  const result = await authService.login(req.body, req);
  setAuthCookies(req, res, result.tokens);
  res.json(result);
};

exports.refresh = async (req, res) => {
  const refreshToken = req.body.refreshToken || req.cookies?.refreshToken;
  const tokens = await authService.refresh(refreshToken);
  res.cookie('accessToken', tokens.accessToken, {
    ...getCookieOptions(req),
    maxAge: 15 * 60 * 1000
  });
  res.json(tokens);
};

exports.logout = async (req, res) => {
  await authService.logout(req.body?.refreshToken || req.cookies?.refreshToken);
  const cookieOptions = { path: '/' };
  res.clearCookie('accessToken', cookieOptions);
  res.clearCookie('refreshToken', cookieOptions);
  res.status(204).send();
};

exports.verifyEmail = async (req, res) => {
  const result = await authService.verifyEmail(req.body, req);
  setAuthCookies(req, res, result.tokens);
  res.json({
    success: true,
    message: 'Email verified successfully.',
    user: result.user,
    tokens: result.tokens
  });
};

exports.verifyOtp = exports.verifyEmail;

exports.sendOtp = async (req, res) => {
  const result = await authService.sendOtp(req.body);
  res.json({
    success: true,
    message: 'Verification code sent successfully.',
    ...result
  });
};

exports.forgotPassword = async (req, res) => {
  const result = await authService.forgotPassword(req.body, req);
  res.json({ message: 'If the email exists, reset instructions were created.', ...result });
};

exports.resetPassword = async (req, res) => {
  await authService.resetPassword(req.body);
  res.json({ message: 'Password reset complete.' });
};
