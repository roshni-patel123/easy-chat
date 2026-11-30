const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

exports.helmetMiddleware = helmet({
  contentSecurityPolicy: false
});

const isLocalOrLan = (urlStr) => {
  if (!urlStr) return true;
  try {
    const url = new URL(urlStr);
    const hostname = url.hostname;
    // Check localhost / loopback
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return true;
    // Check 192.168.x.x
    if (hostname.startsWith('192.168.')) return true;
    // Check 10.x.x.x
    if (hostname.startsWith('10.')) return true;
    // Check 172.16.x.x to 172.31.x.x
    const parts = hostname.split('.');
    if (parts.length === 4 && parts[0] === '172') {
      const secondPart = parseInt(parts[1], 10);
      if (secondPart >= 16 && secondPart <= 31) return true;
    }
    return false;
  } catch (e) {
    return false;
  }
};

exports.corsOriginCheck = (origin, callback) => {
  // Always permit any origin in development mode to support any local network or proxy tunnel
  if (process.env.NODE_ENV === 'development') {
    callback(null, true);
    return;
  }

  const envOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  // Auto-detect and permit local development ports to avoid CORS blocks
  const currentPort = process.env.PORT || 7080;
  const dynamicOrigins = [
    'http://localhost:7080',
    'http://localhost:7081',
    'http://127.0.0.1:7080',
    'http://127.0.0.1:7081',
    `http://localhost:${currentPort}`,
    `http://127.0.0.1:${currentPort}`,
    process.env.APP_URL
  ].filter(Boolean);

  const allowedOrigins = [...new Set([...envOrigins, ...dynamicOrigins])];

  if (!origin || allowedOrigins.includes(origin) || isLocalOrLan(origin)) {
    callback(null, true);
    return;
  }

  callback(new Error(`CORS origin is not allowed. Origin was: ${origin}`));
};

exports.corsMiddleware = cors({
  origin: exports.corsOriginCheck,
  credentials: true
});

exports.authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false
});

exports.apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false
});
